import { TrialLicenseGate, createEmptyProject } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { DawSession } from './session.js';

describe('export_dawproject', () => {
  it('blocks export after trial', async () => {
    const past = new Date();
    past.setDate(past.getDate() - 1);
    const session = new DawSession(createEmptyProject(), {
      license: new TrialLicenseGate(past.toISOString()),
    });
    await expect(session.exportDawproject()).rejects.toThrow(/trial/i);
  });

  it('returns dawproject bytes when trial active', async () => {
    const future = new Date();
    future.setDate(future.getDate() + 7);
    const session = new DawSession(createEmptyProject(), {
      license: new TrialLicenseGate(future.toISOString()),
    });
    const result = await session.exportDawproject();
    expect(result.format).toBe('dawproject');
    expect(result.byteLength).toBeGreaterThan(100);
    expect(result.data).toBeTruthy();
    expect(result.suggestedFilename.endsWith('.dawproject')).toBe(true);
  });
});