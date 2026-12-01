import { describe, expect, it } from 'vitest';

import { DEFAULT_AI_MAX_TOKENS } from './config.js';
import { resolveAiProviderFromEnv } from './env-config.js';

describe('resolveAiProviderFromEnv', () => {
  it('defaults max_tokens and reasoning_effort low', () => {
    const r = resolveAiProviderFromEnv({
      REELDEMO_AI_BASE_URL: 'http://127.0.0.1:8080/v1',
      REELDEMO_AI_MODEL: 'MiniMax-M3.1-Flash',
    });
    expect(r.configured).toBe(true);
    expect(r.config?.maxTokens).toBe(DEFAULT_AI_MAX_TOKENS);
    expect(r.config?.reasoningEffort).toBe('low');
  });

  it('parses REELDEMO_AI_MAX_TOKENS override', () => {
    const r = resolveAiProviderFromEnv({
      REELDEMO_AI_BASE_URL: 'http://127.0.0.1:8080/v1',
      REELDEMO_AI_MODEL: 'test',
      REELDEMO_AI_MAX_TOKENS: '512',
    });
    expect(r.config?.maxTokens).toBe(512);
  });

  it('parses REELDEMO_AI_RESPONSE_FORMAT', () => {
    const r = resolveAiProviderFromEnv({
      REELDEMO_AI_BASE_URL: 'http://127.0.0.1:8080/v1',
      REELDEMO_AI_MODEL: 'test',
      REELDEMO_AI_RESPONSE_FORMAT: 'none',
    });
    expect(r.config?.responseFormat).toBe('none');
  });

  it('omits reasoning when env is explicitly empty', () => {
    const r = resolveAiProviderFromEnv({
      REELDEMO_AI_BASE_URL: 'http://127.0.0.1:8080/v1',
      REELDEMO_AI_MODEL: 'test',
      REELDEMO_AI_REASONING_EFFORT: '',
    });
    expect(r.config?.reasoningEffort).toBeUndefined();
  });
});