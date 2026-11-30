import { TrialLicenseGate, createEmptyProject } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { DawSession } from './session.js';

describe('export_project', () => {
  it('blocks export after trial', async () => {
    const past = new Date();
    past.setDate(past.getDate() - 1);
    const session = new DawSession(createEmptyProject(), {
      license: new TrialLicenseGate(past.toISOString()),
    });
    await expect(session.exportProject()).rejects.toThrow(/trial/i);
  });

  it('returns stub wav bytes when trial active', async () => {
    const future = new Date();
    future.setDate(future.getDate() + 7);
    const session = new DawSession(createEmptyProject(), {
      license: new TrialLicenseGate(future.toISOString()),
    });
    const result = await session.exportProject();
    expect(result.format).toBe('wav');
    expect(result.byteLength).toBeGreaterThan(44);
    expect(result.data).toBeTruthy();
    expect(result.stub).toBe(true);
  });
});