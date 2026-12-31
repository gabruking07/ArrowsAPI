import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { CoinTransaction, Wallet } from '../database/models/Economy.js';

await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
let walletCount = 0;
let mismatchCount = 0;
try {
  const cursor = Wallet.find().select('playerId balance debtBalance').lean().cursor();
  for await (const wallet of cursor) {
    walletCount += 1;
    const last = await CoinTransaction.findOne({ playerId: wallet.playerId }).sort({ createdAt: -1, _id: -1 }).select('updatedBalance').lean();
    if (last && last.updatedBalance !== wallet.balance) mismatchCount += 1;
    if (!last && wallet.balance !== 0) mismatchCount += 1;
  }
  console.info(JSON.stringify({ walletsChecked: walletCount, mismatches: mismatchCount, repairsPerformed: false }));
  if (mismatchCount) process.exitCode = 1;
} finally { await mongoose.disconnect(); }
