import { randomInt, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { PlayBillingJob, Purchase } from '../../database/models/Operations.js';
import { decryptConfigurationSecret, encryptConfigurationSecret } from '../../security/configuration-crypto.js';
import { acknowledgeProductPurchase, consumeProductPurchase, verifyProductPurchase } from './google-play.js';

export async function enqueuePlayBillingJob(input: {
  type: 'consume' | 'acknowledge';
  purchaseId: string | mongoose.Types.ObjectId;
  productId: string;
  tokenHash: string;
  purchaseToken: string;
  session?: mongoose.ClientSession;
}) {
  const jobKey = `play:${input.type}:${input.tokenHash}`;
  const options = input.session ? { session: input.session } : {};
  await PlayBillingJob.updateOne({ jobKey }, { $setOnInsert: {
    jobKey, type: input.type, purchaseId: input.purchaseId, productId: input.productId,
    tokenHash: input.tokenHash, encryptedPurchaseToken: encryptConfigurationSecret(input.purchaseToken),
    status: 'pending', attempts: 0, nextAttemptAt: new Date(),
  } }, { upsert: true, ...options });
  // Terminal jobs require the audited admin retry operation; ordinary enqueue is not a retry.
}

let workerTimer: ReturnType<typeof setInterval> | undefined;
let workerRunning = false;

export async function processOneBillingJob() {
  const now = new Date();
  const staleLock = new Date(now.getTime() - 5 * 60_000);
  const lockOwner = randomUUID();
  const job = await PlayBillingJob.findOneAndUpdate({
    $or: [
      { status: 'pending', nextAttemptAt: { $lte: now } },
      { status: 'running', lockedAt: { $lte: staleLock } },
    ],
  }, { $set: { status: 'running', lockedAt: now, lockOwner, lastErrorCode: '' }, $inc: { attempts: 1 } }, { new: true, sort: { nextAttemptAt: 1, createdAt: 1 } }).select('+encryptedPurchaseToken +tokenHash');
  if (!job) return false;

  try {
    const token = decryptConfigurationSecret(job.encryptedPurchaseToken);
    const verified = await verifyProductPurchase(job.productId, token);
    if (job.type === 'consume' && verified.consumptionState !== 1) await consumeProductPurchase(job.productId, token);
    if (job.type === 'acknowledge' && verified.acknowledgementState !== 1) await acknowledgeProductPurchase(job.productId, token);
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const completed = await PlayBillingJob.updateOne({ _id: job._id, status: 'running', lockOwner }, { $set: { status: 'complete', completedAt: new Date(), lockedAt: null, lockOwner: '', encryptedPurchaseToken: '' } }, { session });
        if (!completed.modifiedCount) return;
        await Purchase.updateOne({ _id: job.purchaseId, state: { $in: ['consume_pending', 'acknowledge_pending'] } }, { $set: { state: 'verified' } }, { session });
      });
    } finally { await session.endSession(); }
    console.info(JSON.stringify({ level: 'info', event: 'play.fulfillment.complete', purchaseId: String(job.purchaseId), type: job.type }));
  } catch (error) {
    const issue = error as Error & { code?: string | number };
    const attempts = job.attempts;
    const terminal = attempts >= 30;
    const exponential = Math.min(3_600_000, 2_000 * 2 ** Math.min(attempts, 10));
    const nextAttemptAt = new Date(Date.now() + exponential + randomInt(0, 2_001));
    await PlayBillingJob.updateOne({ _id: job._id, status: 'running', lockOwner }, { $set: {
      status: terminal ? 'failed' : 'pending', nextAttemptAt, lockedAt: null, lockOwner: '',
      lastErrorCode: String(issue.code ?? 'PROVIDER_ERROR').slice(0, 80),
    } });
    console.error(JSON.stringify({ level: 'error', event: 'play.fulfillment.retry', purchaseId: String(job.purchaseId), type: job.type, attempts, terminal, code: issue.code ?? 'PROVIDER_ERROR' }));
  }
  return true;
}

async function processAvailableBillingJobs() {
  if (workerRunning) return;
  workerRunning = true;
  try {
    // Bound each tick so HTTP service remains responsive when providers are slow.
    for (let count = 0; count < 3; count += 1) if (!await processOneBillingJob()) break;
  } catch (error) {
    const issue = error as Error & { code?: string | number };
    console.error(JSON.stringify({ level: 'error', event: 'play.fulfillment.worker_error', code: issue.code ?? 'DATABASE_ERROR' }));
  } finally { workerRunning = false; }
}

export function startBillingJobWorker() {
  if (workerTimer) return () => undefined;
  void processAvailableBillingJobs();
  workerTimer = setInterval(() => void processAvailableBillingJobs(), 5_000);
  workerTimer.unref();
  return async () => {
    if (workerTimer) clearInterval(workerTimer);
    workerTimer = undefined;
    const deadline = Date.now() + 8_000;
    while (workerRunning && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 100));
  };
}
