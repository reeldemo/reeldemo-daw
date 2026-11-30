import { describe, expect, it } from 'vitest';

import { AI_SKETCH_JOB_KIND } from '@reeldemo/ai-provider';

import { DawSession } from './session.js';

describe('command bus ai-provider jobs', () => {
  it('exposes job_id compatible with get_job / cancel_job', async () => {
    const session = new DawSession();
    const job = session.startAiSketchJob('techno');

    expect(job.kind).toBe(AI_SKETCH_JOB_KIND);
    expect(session.getJob(job.id)?.id).toBe(job.id);

    const deadline = Date.now() + 3_000;
    while (Date.now() < deadline) {
      const state = session.getJob(job.id);
      if (state?.status === 'completed') break;
      await new Promise((r) => setTimeout(r, 25));
    }

    const completed = session.getJob(job.id);
    expect(completed?.status).toBe('completed');
    expect(completed?.result).toBeTruthy();
  });
});