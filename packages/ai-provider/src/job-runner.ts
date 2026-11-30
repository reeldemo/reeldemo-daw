import { generateSketch, type GenerateSketchOptions } from './generate-sketch.js';
import type { SketchContext, SketchResult } from './sketch-schema.js';

export type AiJobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface AiJobRecord {
  id: string;
  kind: string;
  status: AiJobStatus;
  createdAt: string;
  updatedAt: string;
  progress?: number;
  message?: string;
  result?: unknown;
  error?: string;
}

/** Subset of command-bus `JobStore` used for long-running AI work. */
export interface CommandBusJobStore {
  createJob(kind: string): AiJobRecord;
  getJob(id: string): AiJobRecord | undefined;
  updateJob(id: string, patch: Partial<AiJobRecord>): AiJobRecord | undefined;
  cancelJob(id: string): AiJobRecord | undefined;
}

export interface SketchJobRequest {
  prompt: string;
  context?: SketchContext;
  generateOptions?: GenerateSketchOptions;
  onComplete?: (result: SketchResult | undefined, error: string | undefined) => void;
}

export const AI_SKETCH_JOB_KIND = 'ai.generate_sketch';

/**
 * Enqueues sketch generation on the command-bus job store (`job_id` / `get_job` / `cancel_job`).
 */
export function startSketchGenerationJob(
  store: CommandBusJobStore,
  request: SketchJobRequest,
): AiJobRecord {
  const job = store.createJob(AI_SKETCH_JOB_KIND);
  void runSketchJob(store, job.id, request);
  return job;
}

async function runSketchJob(
  store: CommandBusJobStore,
  jobId: string,
  request: SketchJobRequest,
): Promise<void> {
  const current = store.getJob(jobId);
  if (!current || current.status === 'cancelled') return;

  store.updateJob(jobId, { status: 'running', progress: 0, message: 'Generating sketch' });

  const abort = new AbortController();

  const poll = setInterval(() => {
    const j = store.getJob(jobId);
    if (j?.status === 'cancelled') {
      abort.abort(new DOMException('Job cancelled', 'AbortError'));
    }
  }, 50);

  try {
    const result: SketchResult = await generateSketch(request.prompt, request.context, {
      ...request.generateOptions,
      signal: abort.signal,
      onProgress: (progress, message) => {
        store.updateJob(jobId, { progress, message });
      },
    });

    const after = store.getJob(jobId);
    if (after?.status === 'cancelled') return;

    store.updateJob(jobId, {
      status: 'completed',
      progress: 1,
      message: 'Sketch ready',
      result,
    });
    request.onComplete?.(result, undefined);
  } catch (err) {
    const after = store.getJob(jobId);
    if (after?.status === 'cancelled') return;

    const message = err instanceof Error ? err.message : String(err);
    store.updateJob(jobId, {
      status: 'failed',
      error: message,
      message: 'Sketch generation failed',
    });
    request.onComplete?.(undefined, message);
  } finally {
    clearInterval(poll);
  }
}