import { describe, expect, it } from 'vitest';

import { AiProviderError, sanitizeForLog } from './errors.js';

describe('sanitizeForLog', () => {
  it('redacts bearer tokens', () => {
    expect(sanitizeForLog('failed Bearer sk-secret-key-abc')).toContain('[redacted]');
    expect(sanitizeForLog('failed Bearer sk-secret-key-abc')).not.toContain('sk-secret');
  });

  it('AiProviderError sanitizes message', () => {
    const err = new AiProviderError('auth Bearer sk-live-12345 failed');
    expect(err.message).not.toContain('sk-live');
  });
});