import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { Timestamp, type CollectionReference, type DocumentReference, type Query, type Transaction } from 'firebase-admin/firestore';
import { database, gameData } from './firestore.js';
import { aggregateRecords, field, matches, sortRecords, updatedRecord, type Fields, type Sort } from './record-query.js';
import { recordId, type RecordData, type RecordSchema, type Shape } from './record-schema.js';

type Change = { ref: DocumentReference; schema: RecordSchema<Shape>; before: Fields | null; after: Fields | null };
type Options = { session?: RecordSession; upsert?: boolean; new?: boolean; runValidators?: boolean; setDefaultsOnInsert?: boolean; sort?: Sort; ordered?: boolean };
type Entry<T> = T & { save(options?: Options): Promise<Entry<T>>; toObject(): T };
type UpdateResult = { matchedCount: number; modifiedCount: number; upsertedCount: number; deletedCount: number };
type BulkOperation = { updateOne: { filter: Fields; update: Fields; upsert?: boolean } };

export function recordConflict() {
  return Object.assign(new Error('A record with this key already exists.'), { code: 11000 });
}

function dataValue(value: unknown, encode = false): unknown {
  if (value instanceof Timestamp) return value.toDate();
  if (Array.isArray(value)) return value.map((item) => dataValue(item, encode));
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).filter(([, item]) => !encode || item !== undefined).map(([key, item]) => [key, dataValue(item, encode)]));
  }
  return value;
}

function queryPlan(collection: CollectionReference, filter: Fields): Query {
  const exact = Object.entries(filter).filter(([key, value]) => !key.startsWith('$') && (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'));
  const equality = exact.find(([key]) => key === 'playerId') ?? exact.find(([, value]) => typeof value === 'string') ?? exact[0];
  if (equality) return collection.where(equality[0], '==', equality[1]);
  for (const [key, value] of Object.entries(filter)) {
    if (key.startsWith('$') || !value || typeof value !== 'object') continue;
    const range = Object.entries(value).find(([operator, bound]) => ['$gte', '$gt', '$lte', '$lt'].includes(operator) && (bound instanceof Date || typeof bound === 'number'));
    if (!range) continue;
    const operators = { $gte: '>=', $gt: '>', $lte: '<=', $lt: '<' } as const;
    return collection.where(key, operators[range[0] as keyof typeof operators], range[1]);
  }
  return collection;
}

export class RecordSession {
  private tx?: Transaction;
  private changes = new Map<string, Change>();

  async withTransaction<T>(operation: () => Promise<T>) {
    return database.runTransaction(async (transaction) => {
      this.tx = transaction;
      this.changes = new Map();
      try {
        const result = await operation();
        // Firestore requires transaction reads to finish before any writes are sent.
        await this.flush(transaction);
        return result;
      } finally {
        this.tx = undefined;
        this.changes.clear();
      }
    });
  }

  async endSession() {
    if (this.tx) throw new Error('Cannot close a running document transaction.');
  }

  async get(ref: DocumentReference) {
    const pending = this.changes.get(ref.path);
    if (pending) return pending.after ? structuredClone(pending.after) : null;
    const snapshot = this.tx ? await this.tx.get(ref) : await ref.get();
    return snapshot.exists ? dataValue(snapshot.data()) as Fields : null;
  }

  async find(collection: CollectionReference, filter: Fields) {
    if (typeof filter._id === 'string' && filter._id.length > 0 && !filter._id.includes('/')) {
      const row = await this.get(collection.doc(filter._id));
      return row && matches(row, filter) ? [row] : [];
    }
    const { $or, ...common } = filter;
    const branches = Array.isArray($or) && $or.length ? $or as Fields[] : [{}];
    const matchesByBranch = await Promise.all(branches.map((branch) => {
      const query = queryPlan(collection, { ...common, ...branch });
      return this.tx ? this.tx.get(query) : query.get();
    }));
    const rows = new Map(matchesByBranch.flatMap((snapshot) => snapshot.docs.map((doc) => [doc.id, dataValue(doc.data()) as Fields])));
    for (const change of this.changes.values()) {
      if (change.ref.parent.path !== collection.path) continue;
      if (change.after) rows.set(change.ref.id, structuredClone(change.after));
      else rows.delete(change.ref.id);
    }
    return [...rows.values()].filter((row) => matches(row, filter));
  }

  stage(ref: DocumentReference, schema: RecordSchema<Shape>, before: Fields | null, after: Fields | null) {
    if (!this.tx) throw new Error('An active document transaction is required.');
    const previous = this.changes.get(ref.path);
    this.changes.set(ref.path, { ref, schema, before: previous ? previous.before : before, after });
  }

  private async flush(transaction: Transaction) {
    const uniqueKeys = (change: Change, row: Fields | null) => change.schema.indexes.flatMap(({ fields, options }) => {
      if (!row || !options.unique || (options.partialFilterExpression && !matches(row, options.partialFilterExpression))) return [];
      const values = fields.map((key) => field(row, key));
      if (options.sparse && values.every((value) => value == null)) return [];
      const key = createHash('sha256').update(JSON.stringify([change.schema.options.collection, fields, values])).digest('hex');
      const filter: Fields = { ...options.partialFilterExpression, ...Object.fromEntries(fields.map((field, index) => [field, values[index] ?? null])) };
      return [{ ref: gameData.collection('recordKeys').doc(key), filter }];
    });
    type OwnerChange = { ref: DocumentReference; previous: Set<string>; next?: { path: string; purgeAt?: Date; collection: CollectionReference; filter: Fields } };
    const owners = new Map<string, OwnerChange>();
    for (const change of this.changes.values()) {
      for (const { ref } of uniqueKeys(change, change.before)) {
        const key = owners.get(ref.path) ?? { ref, previous: new Set<string>() };
        key.previous.add(change.ref.path);
        owners.set(ref.path, key);
      }
      for (const { ref, filter } of uniqueKeys(change, change.after)) {
        const key: OwnerChange = owners.get(ref.path) ?? { ref, previous: new Set<string>() };
        if (key.next && key.next.path !== change.ref.path) throw recordConflict();
        const expiry = change.after?.purgeAt;
        key.next = { path: change.ref.path, collection: change.ref.parent, filter,
          ...(expiry instanceof Date ? { purgeAt: expiry } : {}) };
        owners.set(ref.path, key);
      }
    }
    for (const key of owners.values()) {
      const prior = await transaction.get(key.ref);
      const owner = prior.get('owner') as string | undefined;
      if (key.next && owner && owner !== key.next.path && !key.previous.has(owner)) {
        const existing = await transaction.get(database.doc(owner));
        if (existing.exists) throw recordConflict();
      }
      // Expired index records can be removed before the corresponding business record.
      if (key.next?.purgeAt && !owner) {
        const snapshot = await transaction.get(queryPlan(key.next.collection, key.next.filter));
        if (snapshot.docs.some((doc) => doc.ref.path !== key.next!.path && !key.previous.has(doc.ref.path) && matches(dataValue(doc.data()) as Fields, key.next!.filter))) throw recordConflict();
      }
    }
    for (const { ref, next } of owners.values()) {
      if (next) transaction.set(ref, { owner: next.path, ...(next.purgeAt ? { purgeAt: next.purgeAt } : {}) });
      else transaction.delete(ref);
    }
    for (const change of this.changes.values()) {
      if (change.after) transaction.set(change.ref, dataValue(change.after, true) as Fields);
      else transaction.delete(change.ref);
    }
  }
}

type QueryState = { session?: RecordSession; projection?: string; sort?: Sort; skip: number; limit?: number; lean: boolean };

class RecordQuery<T, Flat = T> implements PromiseLike<T> {
  private state: QueryState = { skip: 0, lean: false };

  constructor(private readonly run: (state: QueryState) => Promise<unknown>) {}

  session(session?: RecordSession | null) { this.state.session = session ?? undefined; return this; }
  select(selection: string) { this.state.projection = selection; return this; }
  sort(sort: Sort) { this.state.sort = sort; return this; }
  skip(amount: number) { this.state.skip = amount; return this; }
  limit(amount: number) { this.state.limit = amount; return this; }
  lean() { this.state.lean = true; return this as unknown as RecordQuery<Flat>; }
  exec(): Promise<T> { return this.run(this.state) as Promise<T>; }

  then<TResult1 = T, TResult2 = never>(resolve?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null, reject?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null) {
    return this.exec().then(resolve, reject);
  }

  catch<TResult = never>(reject?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null) {
    return this.exec().catch(reject);
  }
}

function project(row: Fields, hidden: Set<string>, selection?: string) {
  const names = selection?.trim().split(/\s+/).filter(Boolean) ?? [];
  const include = new Set(names.filter((name) => !name.startsWith('-') && !name.startsWith('+')));
  const add = new Set(names.filter((name) => name.startsWith('+')).map((name) => name.slice(1)));
  const exclude = new Set(names.filter((name) => name.startsWith('-')).map((name) => name.slice(1)));
  return Object.fromEntries(Object.entries(row).filter(([key]) => !exclude.has(key) && (add.has(key) || (!hidden.has(key) && (!include.size || include.has(key) || key === '_id')))));
}

export function defineModel<T extends Shape>(schema: RecordSchema<T>) {
  type Row = RecordData<T>;
  const collection = gameData.collection(schema.options.collection);
  const ttl = schema.indexes.find(({ options }) => options.expireAfterSeconds !== undefined);

  function normalize(row: Fields, insert: boolean) {
    const data = schema.normalize(row, insert);
    if (ttl) {
      const expiration = data[ttl.fields[0]!];
      if (expiration instanceof Date) data.purgeAt = new Date(expiration.getTime() + ttl.options.expireAfterSeconds! * 1_000);
    }
    return data;
  }

  async function write<R>(session: RecordSession | undefined, operation: (active: RecordSession) => Promise<R>) {
    if (session) return operation(session);
    const active = new RecordSession();
    return active.withTransaction(() => operation(active));
  }

  function entry(row: Fields, session?: RecordSession) {
    const document = row as Entry<Row>;
    const originals = structuredClone(row);
    Object.defineProperties(document, {
      toObject: { value: () => ({ ...document }) },
      save: { value: async (options?: Options) => write(options?.session ?? session, async (active) => {
        const ref = collection.doc(document._id);
        const prior = await active.get(ref);
        if (!prior) throw new Error('The record no longer exists.');
        const next = { ...prior };
        for (const [key, value] of Object.entries(document)) {
          if (!isDeepStrictEqual(originals[key], value)) next[key] = value;
        }
        active.stage(ref, schema, prior, normalize(next, false));
        return document;
      }) },
    });
    return document;
  }

  function present(row: Fields, state: QueryState) {
    const visible = project(row, schema.hidden, state.projection);
    return state.lean ? visible as Row : entry(visible, state.session);
  }

  async function rows(state: QueryState, filter: Fields) {
    const matching = await (state.session ?? new RecordSession()).find(collection, filter);
    if (state.sort) sortRecords(matching, state.sort);
    return matching.slice(state.skip, state.limit === undefined ? undefined : state.skip + state.limit);
  }

  async function insert(input: Fields, active: RecordSession) {
    const id = typeof input._id === 'string' ? input._id : recordId();
    const reference = collection.doc(id);
    if (await active.get(reference)) throw recordConflict();
    const data = normalize({ ...input, _id: id }, true);
    active.stage(reference, schema, null, data);
    return data;
  }

  async function update(filter: Fields, changes: Fields, options: Options, active: RecordSession, multiple: boolean, sort?: Sort) {
    let selected = await active.find(collection, filter);
    if (sort) sortRecords(selected, sort);
    if (!multiple) selected = selected.slice(0, 1);
    if (!selected.length && options.upsert) {
      const initial = Object.fromEntries(Object.entries(filter).filter(([key, value]) => !key.startsWith('$') && (value == null || ['string', 'boolean', 'number'].includes(typeof value))));
      const row = await insert(updatedRecord(initial, changes, true), active);
      return { row, previous: null, matchedCount: 0, modifiedCount: 0, upsertedCount: 1, deletedCount: 0 };
    }
    let modifiedCount = 0;
    let row: Fields | null = null;
    for (const current of selected) {
      const next = updatedRecord(current, changes, false);
      row = current;
      if (isDeepStrictEqual(current, next)) continue;
      row = normalize(next, false);
      active.stage(collection.doc(String(current._id)), schema, current, row);
      modifiedCount++;
    }
    return { row, previous: selected[0] ?? null, matchedCount: selected.length, modifiedCount, upsertedCount: 0, deletedCount: 0 };
  }

  function findOne(filter: Fields) {
    return new RecordQuery<Entry<Row> | null, Row | null>(async (state) => {
      const row = (await rows({ ...state, limit: 1 }, filter))[0];
      return row ? present(row, state) : null;
    });
  }

  function findOneAndUpdate(filter: Fields, changes: Fields, options: Options = {}) {
    return new RecordQuery<Entry<Row> | null, Row | null>((state) => write(state.session ?? options.session, async (active) => {
      const result = await update(filter, changes, options, active, false, state.sort ?? options.sort);
      const row = options.new ? result.row : result.previous;
      return row ? present(row, state) : null;
    }));
  }

  function create(input: Fields, options?: Options): Promise<Entry<Row>>;
  function create(input: Fields[], options?: Options): Promise<Entry<Row>[]>;
  function create(input: Fields | Fields[], options?: Options) {
    return write(options?.session, async (active) => {
      if (!Array.isArray(input)) return entry(await insert(input, active));
      const results = [];
      for (const record of input) results.push(entry(await insert(record, active)));
      return results;
    });
  }

  function deletions(filter: Fields, options: Options, multiple: boolean) {
    return new RecordQuery<UpdateResult>((state) => write(state.session ?? options.session, async (active) => {
      const found = await active.find(collection, filter);
      const selected = multiple ? found : found.slice(0, 1);
      for (const row of selected) active.stage(collection.doc(String(row._id)), schema, row, null);
      return { matchedCount: selected.length, modifiedCount: 0, upsertedCount: 0, deletedCount: selected.length };
    }));
  }

  return {
    create, findOne, findOneAndUpdate,
    findById: (id: unknown) => findOne({ _id: id }),
    findByIdAndUpdate: (id: unknown, changes: Fields, options?: Options) => findOneAndUpdate({ _id: id }, changes, options),
    find: (filter: Fields = {}) => new RecordQuery<Entry<Row>[], Row[]>(async (state) => (await rows(state, filter)).map((row) => present(row, state))),
    exists: (filter: Fields) => new RecordQuery<{ _id: string } | null>(async (state) => {
      const row = (await rows({ ...state, limit: 1 }, filter))[0];
      return row ? { _id: String(row._id) } : null;
    }),
    countDocuments: (filter: Fields = {}) => new RecordQuery<number>(async (state) => (await rows(state, filter)).length),
    updateOne: (filter: Fields, changes: Fields, options: Options = {}) => new RecordQuery<UpdateResult>((state) => write(state.session ?? options.session, (active) => update(filter, changes, options, active, false))),
    updateMany: (filter: Fields, changes: Fields, options: Options = {}) => new RecordQuery<UpdateResult>((state) => write(state.session ?? options.session, (active) => update(filter, changes, options, active, true))),
    deleteOne: (filter: Fields, options: Options = {}) => deletions(filter, options, false),
    deleteMany: (filter: Fields, options: Options = {}) => deletions(filter, options, true),
    aggregate: (stages: Fields[]) => new RecordQuery<Array<{ _id: unknown; count?: number; total?: number }>>(async (state) => aggregateRecords(await rows(state, stages[0]?.$match as Fields ?? {}), stages)),
    bulkWrite: async (operations: BulkOperation[], options: Options = {}) => write(options.session, async (active) => {
      let upsertedCount = 0;
      for (const { updateOne } of operations) {
        upsertedCount += (await update(updateOne.filter, updateOne.update, { upsert: updateOne.upsert }, active, false)).upsertedCount;
      }
      return { upsertedCount };
    }),
  };
}
