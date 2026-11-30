import {
  startSketchGenerationJob,
  type GenerateSketchOptions,
  type SketchContext,
} from '@reeldemo/ai-provider';

import type { JobRecord } from './jobs.js';
import type { JobStore } from './jobs.js';

export interface AiSketchJobRequest {
  prompt: string;
  context?: SketchContext;
  generateOptions?: GenerateSketchOptions;
}

/** Wire `@reeldemo/ai-provider` sketch jobs into the command-bus `JobStore`. */
export function startAiSketchJob(store: JobStore, request: AiSketchJobRequest): JobRecord {
  return startSketchGenerationJob(store, request);
}