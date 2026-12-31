import mongoose from 'mongoose';
import { env } from '../config/env.js';
import '../database/models/Content.js';
import '../database/models/Economy.js';
import '../database/models/Operations.js';
import '../database/models/Player.js';
import '../database/models/SystemSetting.js';

await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
let issues = 0;
try {
  for (const name of mongoose.modelNames()) {
    const model = mongoose.model(name);
    const actual = await model.collection.listIndexes().toArray();
    for (const [key, options] of model.schema.indexes()) {
      const found = actual.find((index) => JSON.stringify(index.key) === JSON.stringify(key));
      if (!found) { console.error(JSON.stringify({ model: name, issue: 'missing_index', key, expected: options })); issues += 1; continue; }
      const mismatches: string[] = [];
      for (const option of ['unique', 'sparse', 'expireAfterSeconds'] as const) if (options[option] !== undefined && found[option] !== options[option]) mismatches.push(option);
      if (mismatches.length) { console.error(JSON.stringify({ model: name, issue: 'index_option_mismatch', key, mismatches })); issues += 1; }
    }
  }
  console.info(JSON.stringify({ checkedModels: mongoose.modelNames().length, issues, writesPerformed: false }));
  if (issues) process.exitCode = 1;
} finally { await mongoose.disconnect(); }
