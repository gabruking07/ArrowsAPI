import { randomBytes } from 'node:crypto';

export const recordId = () => randomBytes(12).toString('hex');
export const isRecordId = (id: unknown): id is string => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);

export const Mixed = Symbol('mixed');
type Scalar = StringConstructor | NumberConstructor | BooleanConstructor | DateConstructor | typeof Mixed;
type FieldType = Scalar | readonly Scalar[];
type FieldOptions = {
  type: FieldType;
  required?: boolean;
  default?: unknown;
  unique?: boolean;
  sparse?: boolean;
  index?: boolean;
  enum?: readonly string[];
  select?: boolean;
  maxlength?: number;
  min?: number;
  max?: number;
  lowercase?: boolean;
  trim?: boolean;
};
type Field = FieldType | FieldOptions;
export type Shape = Record<string, Field>;
type ScalarValue<T> = T extends StringConstructor ? string : T extends NumberConstructor ? number :
  T extends BooleanConstructor ? boolean : T extends DateConstructor ? Date : unknown;
type FieldValue<T> = T extends readonly (infer Item)[] ? ScalarValue<Item>[] : ScalarValue<T>;
type Unwrapped<T> = T extends { type: infer Inner } ? Inner : T;
type RequiredKeys<T extends Shape> = { [K in keyof T]: T[K] extends { required: true } | { default: unknown } ? K : never }[keyof T];
type OptionValue<T> = FieldValue<Unwrapped<T>> | (T extends { default: null } ? null : never);
export type RecordData<T extends Shape> = { _id: string; createdAt?: Date; updatedAt?: Date } &
  { -readonly [K in RequiredKeys<T>]: OptionValue<T[K]> } &
  { -readonly [K in Exclude<keyof T, RequiredKeys<T>>]?: OptionValue<T[K]> };

type RecordOptions = { collection: string; timestamps?: boolean; strict?: boolean | 'throw'; versionKey?: boolean };
type IndexOptions = { unique?: boolean; sparse?: boolean; partialFilterExpression?: Record<string, unknown>; expireAfterSeconds?: number };

export class RecordSchema<const T extends Shape> {
  readonly indexes: { fields: string[]; options: IndexOptions }[] = [];
  readonly hidden = new Set(['purgeAt']);

  constructor(readonly fields: T, readonly options: RecordOptions) {
    for (const [key, spec] of Object.entries(fields)) {
      const field = this.field(spec);
      if (field.select === false) this.hidden.add(key);
      if (field.unique) this.indexes.push({ fields: [key], options: { unique: true, sparse: field.sparse } });
    }
  }

  index(fields: Record<string, number>, options: IndexOptions = {}) {
    this.indexes.push({ fields: Object.keys(fields), options });
  }

  private field(value: Field): FieldOptions {
    return typeof value === 'object' && 'type' in value ? value : { type: value };
  }

  private accepts(type: FieldType, value: unknown): boolean {
    if (type === Mixed || value === null) return true;
    if (Array.isArray(type)) return Array.isArray(value) && value.every((item) => this.accepts(type[0] ?? Mixed, item));
    if (type === Date) return value instanceof Date && Number.isFinite(value.getTime());
    if (type === String) return typeof value === 'string';
    if (type === Boolean) return typeof value === 'boolean';
    return typeof value === 'number' && Number.isFinite(value);
  }

  normalize(input: Record<string, unknown>, insert: boolean): Record<string, unknown> {
    const data = { ...input };
    const now = new Date();
    if (this.options.timestamps) {
      if (insert) data.createdAt ??= now;
      data.updatedAt = now;
    }

    if (this.options.strict === 'throw') {
      const unknown = Object.keys(data).find((key) => !Object.hasOwn(this.fields, key) && !['_id', 'createdAt', 'updatedAt', '__v', 'purgeAt'].includes(key));
      if (unknown) throw new Error(`Unknown ${this.options.collection} field ${unknown}.`);
    }
    for (const [key, spec] of Object.entries(this.fields)) {
      const field = this.field(spec);
      let value = data[key];
      if (insert && value === undefined && 'default' in field) {
        value = typeof field.default === 'function' ? field.default() : structuredClone(field.default);
        if (field.type === Date && typeof value === 'number') value = new Date(value);
      }
      if (typeof value === 'string') {
        if (field.trim) value = value.trim();
        if (field.lowercase) value = (value as string).toLowerCase();
      }
      if (field.required && (value === undefined || value === null || value === '')) throw new Error(`Required field ${key} is missing.`);
      if (value === undefined) { delete data[key]; continue; }
      if (!this.accepts(field.type, value) || (field.enum && !field.enum.includes(String(value))) ||
        (typeof value === 'string' && field.maxlength !== undefined && value.length > field.maxlength) ||
        (typeof value === 'number' && (!Number.isFinite(value) || (field.min !== undefined && value < field.min) || (field.max !== undefined && value > field.max)))) {
        throw new Error(`Invalid value for ${this.options.collection}.${key}.`);
      }
      data[key] = value;
    }
    return data;
  }
}
