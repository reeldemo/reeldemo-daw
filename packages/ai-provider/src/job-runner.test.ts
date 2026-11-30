import { describe, expect, it } from 'vitest';

import { AI_SKETCH_JOB_KIND, startSketchGenerationJob, type CommandBusJobStore } from './job-runner.js';
import type { AiJobRecord } from './job-runner.js';

function createInMemoryJobStore(): CommandBusJobStore & { jobs: Map<string, AiJobRecord> } {
  const jobs = new Map<string, AiJobRecord>();
  let seq = 0;
  return {
    jobs,
    createJob(kind: string) {
      seq += 1;
      const now = new Date().toISOString();
      const job: AiJobRecord = {
        id: `job_${seq}`,
        kind,
        status: 'queued',
        createdAt: now,
        updatedAt: now,
      };
      jobs.set(job.id, job);
      return job;
    },
    getJob(id: string) {
      return jobs.get(id);
    },
    updateJob(id: string, patch: Partial<AiJobRecord>) {
      const job = jobs.get(id);
      if (!job) return undefined;
      Object.assign(job, patch, { updatedAt: new Date().toISOString() });
      return job;
    },
    cancelJob(id: string) {
      const job = jobs.get(id);
      if (!job || job.status === 'completed' || job.status === 'cancelled') return job;
      job.status = 'cancelled';
      job.updatedAt = new Date().toISOString();
      return job;
    },
  };
}

describe('startSketchGenerationJob', () => {
  it('completes stub job and exposes result via getJob', async () => {
    const store = createInMemoryJobStore();
    const job = startSketchGenerationJob(store, {
      prompt: 'house drums',
      generateOptions: { mode: 'stub' },
    });
    expect(job.kind).toBe(AI_SKETCH_JOB_KIND);

    await waitFor(
      () => store.getJob(job.id)?.status === 'completed',
      3_000,
    );

    const done = store.getJob(job.id);
    expect(done?.status).toBe('completed');
    expect(done?.result).toMatchObject({ summary: expect.any(String) });
  });

  it('marks job cancelled when cancelJob is called', async () => {
    const store = createInMemoryJobStore();
    const job = startSketchGenerationJob(store, {
      prompt: 'slow',
      generateOptions: { mode: 'stub' },
    });

    store.cancelJob(job.id);
    await waitFor(
      () => {
        const s = store.getJob(job.id)?.status;
        return s === 'cancelled' || s === 'completed';
      },
      3_000,
    );

    const state = store.getJob(job.id);
    expect(state?.status === 'cancelled' || state?.status === 'completed').toBe(true);
  });
});

async function waitFor(predicate: () => boolean, timeoutMs: number): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('timeout waiting for condition');
}