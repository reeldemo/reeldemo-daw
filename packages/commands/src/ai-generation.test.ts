import { describe, expect, it } from 'vitest';

import { DawSession } from './session.js';

const actor = { kind: 'ai' as const, id: 'test', displayName: 'AI' };

describe('runAiGeneration', () => {
  it('completes offline job and stages AI diff', async () => {
    const session = new DawSession();
    const { job } = session.runAiGeneration('dark tribal groove', actor, { env: {} });

    const deadline = Date.now() + 5_000;
    while (Date.now() < deadline) {
      const state = session.getJob(job.id);
      if (state?.status === 'completed' || state?.status === 'failed') break;
      await new Promise((r) => setTimeout(r, 25));
    }

    expect(session.getJob(job.id)?.status).toBe('completed');
    expect(session.getPendingAiDiff()).not.toBeNull();
  });
});