import { isDeepStrictEqual } from 'node:util';

export type Fields = Record<string, unknown>;
export type Sort = Record<string, number>;

export function field(record: Fields, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => (
    value && typeof value === 'object' && Object.hasOwn(value, key) ? (value as Fields)[key] : undefined
  ), record);
}

function compare(left: unknown, right: unknown) {
  const a = left instanceof Date ? left.getTime() : left;
  const b = right instanceof Date ? right.getTime() : right;
  if (a === b || (a == null && b == null)) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a) < String(b) ? -1 : 1;
}

function equal(actual: unknown, expected: unknown): boolean {
  if (expected === null) return actual == null;
  if (expected instanceof RegExp) return typeof actual === 'string' && expected.test(actual);
  if (Array.isArray(actual) && !Array.isArray(expected)) return actual.some((value) => equal(value, expected));
  return isDeepStrictEqual(actual, expected);
}

function isMap(value: unknown): value is Fields {
  return Boolean(value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype);
}

function evaluate(record: Fields, expr: unknown): unknown {
  if (typeof expr === 'string' && expr.startsWith('$')) return field(record, expr.slice(1));
  if (!isMap(expr)) return expr;
  if (Array.isArray(expr.$ifNull)) return expr.$ifNull.map((item) => evaluate(record, item)).find((item) => item != null);
  if (Array.isArray(expr.$lt)) return compare(evaluate(record, expr.$lt[0]), evaluate(record, expr.$lt[1])) < 0;
  throw new Error('Unsupported document expression.');
}

function testField(actual: unknown, condition: unknown) {
  if (!isMap(condition) || !Object.keys(condition).some((key) => key.startsWith('$'))) return equal(actual, condition);
  return Object.entries(condition).every(([operator, expected]) => {
    switch (operator) {
      case '$exists': return (actual !== undefined) === expected;
      case '$ne': return !equal(actual, expected);
      case '$in': return (expected as unknown[]).some((value) => equal(actual, value));
      case '$nin': return !(expected as unknown[]).some((value) => equal(actual, value));
      case '$lt': return actual != null && compare(actual, expected) < 0;
      case '$lte': return actual != null && compare(actual, expected) <= 0;
      case '$gt': return actual != null && compare(actual, expected) > 0;
      case '$gte': return actual != null && compare(actual, expected) >= 0;
      default: throw new Error(`Unsupported document predicate ${operator}.`);
    }
  });
}

export function matches(record: Fields, filter: Fields): boolean {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === '$and') return (condition as Fields[]).every((part) => matches(record, part));
    if (key === '$or') return (condition as Fields[]).some((part) => matches(record, part));
    if (key === '$expr') return evaluate(record, condition) === true;
    return testField(field(record, key), condition);
  });
}

export function sortRecords(rows: Fields[], sort: Sort) {
  const order = Object.entries(sort);
  return rows.sort((a, b) => {
    for (const [key, direction] of order) {
      const difference = compare(field(a, key), field(b, key));
      if (difference) return direction * difference;
    }
    return compare(a._id, b._id);
  });
}

function assign(record: Fields, key: string, value: unknown, remove = false) {
  const keys = key.split('.');
  const last = keys.pop()!;
  if ([...keys, last].some((part) => ['__proto__', 'constructor', 'prototype'].includes(part))) throw new Error('Invalid document field.');
  let parent = record;
  for (const segment of keys) {
    const child = parent[segment];
    if (!isMap(child)) parent[segment] = {};
    parent = parent[segment] as Fields;
  }
  if (remove) delete parent[last];
  else parent[last] = value;
}

export function updatedRecord(previous: Fields, update: Fields, insert: boolean) {
  const record = structuredClone(previous);
  for (const [operator, values] of Object.entries(update)) {
    if (operator === '$setOnInsert' && !insert) continue;
    if (!isMap(values)) throw new Error(`Expected document changes for ${operator}.`);
    for (const [key, value] of Object.entries(values)) {
      switch (operator) {
        case '$setOnInsert':
        case '$set': assign(record, key, value); break;
        case '$unset': assign(record, key, undefined, true); break;
        case '$currentDate': assign(record, key, new Date()); break;
        case '$inc': assign(record, key, Number(field(record, key) ?? 0) + Number(value)); break;
        case '$max': if (compare(field(record, key), value) < 0) assign(record, key, value); break;
        default: throw new Error(`Unsupported document change ${operator}.`);
      }
    }
  }
  return record;
}

export function aggregateRecords(rows: Fields[], stages: Fields[]) {
  for (const stage of stages) {
    if (isMap(stage.$match)) rows = rows.filter((row) => matches(row, stage.$match as Fields));
    else if (isMap(stage.$sort)) rows = sortRecords(rows, stage.$sort as Sort);
    else if (typeof stage.$limit === 'number') rows = rows.slice(0, stage.$limit);
    else if (isMap(stage.$group)) {
      const group = stage.$group;
      const groups = new Map<unknown, Fields>();
      for (const row of rows) {
        const id = evaluate(row, group._id);
        const grouped = groups.get(id) ?? { _id: id };
        for (const [key, computation] of Object.entries(group)) {
          if (key === '_id') continue;
          if (!isMap(computation) || !('$sum' in computation)) throw new Error('Unsupported document aggregation.');
          grouped[key] = Number(grouped[key] ?? 0) + Number(evaluate(row, computation.$sum) ?? 0);
        }
        groups.set(id, grouped);
      }
      rows = [...groups.values()];
    } else throw new Error('Unsupported document aggregation stage.');
  }
  return rows;
}
