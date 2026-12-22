import { randomInt } from 'node:crypto';
import { RecordSession } from '../database/record-store.js';
import { Giveaway, GiveawayParticipant } from '../database/models/Content.js';
import { ArrowsAudit } from '../database/models/Operations.js';

export async function drawEndedGiveaway(giveawayId: string, adminId = 'system:giveaway-lifecycle', reason = 'Scheduled giveaway close and draw') {
  const session = new RecordSession();
  let result: { giveawayId: string; status: 'closed'; participantCount: number; winners: string[] } | undefined;
  try {
    await session.withTransaction(async () => {
      const giveaway = await Giveaway.findOne({ giveawayId, status: 'active', endsAt: { $lte: new Date() } }).session(session);
      if (!giveaway) {
        const closed = await Giveaway.findOne({ giveawayId, status: 'closed' }).session(session).lean();
        if (!closed) throw Object.assign(new Error('Giveaway must be active and ended before drawing winners.'), { status: 409, code: 'GIVEAWAY_NOT_DRAWABLE' });
        const selected = await GiveawayParticipant.find({ giveawayId, selected: true }).select('playerId').session(session).lean();
        result = { giveawayId, status: 'closed', participantCount: closed.drawParticipantCount ?? closed.entryCount ?? 0, winners: selected.map((item) => String(item.playerId)) };
        return;
      }
      const participants = await GiveawayParticipant.find({ giveawayId, selected: false }).select('_id playerId').session(session).lean();
      const target = Math.min(giveaway.maxWinners, participants.length);
      for (let index = 0; index < target; index += 1) {
        const selectedIndex = index + randomInt(participants.length - index);
        [participants[index], participants[selectedIndex]] = [participants[selectedIndex]!, participants[index]!];
      }
      const winners = participants.slice(0, target);
      if (winners.length) await GiveawayParticipant.updateMany({ _id: { $in: winners.map((item) => item._id) }, selected: false }, { $set: { selected: true } }, { session });
      giveaway.status = 'closed';
      giveaway.drawnAt = new Date();
      giveaway.drawAlgorithm = 'node_crypto_randomInt_partial_fisher_yates_v1';
      giveaway.drawParticipantCount = participants.length;
      await giveaway.save({ session });
      const winnerIds = winners.map((item) => String(item.playerId));
      await ArrowsAudit.create([{ adminId, action: 'giveaway.draw', target: giveawayId, reason, after: { participantCount: participants.length, winnerCount: winnerIds.length, algorithm: giveaway.drawAlgorithm, winners: winnerIds }, requestId: '' }], { session });
      result = { giveawayId, status: 'closed', participantCount: participants.length, winners: winnerIds };
    });
  } finally { await session.endSession(); }
  if (!result) throw new Error('Giveaway draw did not complete.');
  return result;
}

let lifecycleTimer: ReturnType<typeof setInterval> | undefined;
let lifecycleRunning = false;

export async function processGiveawayLifecycle() {
  if (lifecycleRunning) return;
  lifecycleRunning = true;
  try {
    const now = new Date();
    await Giveaway.updateMany({ status: 'scheduled', startsAt: { $lte: now } }, { $set: { status: 'active' } });
    const ended = await Giveaway.find({ status: 'active', endsAt: { $lte: now } }).select('giveawayId').sort({ endsAt: 1 }).limit(20).lean();
    for (const giveaway of ended) {
      try { await drawEndedGiveaway(giveaway.giveawayId); }
      catch (error) {
        const issue = error as Error & { code?: string | number };
        console.error(JSON.stringify({ level: 'error', event: 'giveaway.lifecycle.draw_failed', giveawayId: giveaway.giveawayId, code: issue.code ?? 'DATABASE_ERROR' }));
      }
    }
  } catch (error) {
    const issue = error as Error & { code?: string | number };
    console.error(JSON.stringify({ level: 'error', event: 'giveaway.lifecycle.failed', code: issue.code ?? 'DATABASE_ERROR' }));
  } finally { lifecycleRunning = false; }
}

export function startGiveawayLifecycleWorker() {
  if (lifecycleTimer) return () => undefined;
  void processGiveawayLifecycle();
  lifecycleTimer = setInterval(() => void processGiveawayLifecycle(), 15_000);
  lifecycleTimer.unref();
  return async () => {
    if (lifecycleTimer) clearInterval(lifecycleTimer);
    lifecycleTimer = undefined;
    const deadline = Date.now() + 8_000;
    while (lifecycleRunning && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 100));
  };
}
