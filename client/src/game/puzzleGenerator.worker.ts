import {
  generateCampaignLevelUncached,
  generateSingleDailyChallengeUncached,
} from './puzzleGenerator';
import type { PuzzleLevel } from './types';

type GenerationRequest =
  | { requestId: number; kind: 'campaign'; levelNumber: number }
  | { requestId: number; kind: 'daily'; dateKey: string };

interface GenerationResponse {
  type?: 'ready';
  requestId: number;
  level?: PuzzleLevel;
  error?: string;
  computeMs?: number;
}

interface WorkerPort {
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent<GenerationRequest>) => void
  ): void;
  postMessage(message: GenerationResponse): void;
}

const worker = self as unknown as WorkerPort;

worker.postMessage({ type: 'ready', requestId: 0 });

worker.addEventListener('message', (event) => {
  const request = event.data;
  const startedAt = performance.now();
  try {
    worker.postMessage({
      requestId: request.requestId,
      level:
        request.kind === 'campaign'
          ? generateCampaignLevelUncached(request.levelNumber)
          : generateSingleDailyChallengeUncached(request.dateKey),
      computeMs: performance.now() - startedAt,
    });
  } catch (error) {
    worker.postMessage({
      requestId: request.requestId,
      error: error instanceof Error ? error.message : 'Level generation failed.',
      computeMs: performance.now() - startedAt,
    });
  }
});
