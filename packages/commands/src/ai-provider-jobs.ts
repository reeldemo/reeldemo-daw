import {
  startSketchGenerationJob,
  type GenerateSketchOptions,
  type SketchContext,
} from '@reeldemo/ai-provider';
import type { SketchResult } from '@reeldemo/ai-provider';

import type { JobRecord } from './jobs.js';
import type { DawSession } from './session.js';

export interface AiSketchJobRequest {
  prompt: string;
  context?: SketchContext;
  generateOptions?: GenerateSketchOptions;
  onComplete?: (result: SketchResult | undefined, error: string | undefined) => void;
}

/** Wire `@reeldemo/ai-provider` sketch jobs into the command-bus `JobStore`. */
export function startAiSketchJob(session: DawSession, request: AiSketchJobRequest): JobRecord {
  return startSketchGenerationJob(session.getJobStore(), request) as JobRecord;
}