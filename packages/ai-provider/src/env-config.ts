import type { AiProviderConfig } from './config.js';
import {
  DEFAULT_AI_MAX_TOKENS,
  EXAMPLE_LOCAL_COMPATIBLE_CONFIG,
  parseAiResponseFormatMode,
} from './config.js';

function parseMaxTokens(env: Record<string, string | undefined>): number {
  const raw = env.REELDEMO_AI_MAX_TOKENS?.trim();
  if (!raw) return DEFAULT_AI_MAX_TOKENS;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_AI_MAX_TOKENS;
}

function parseReasoningEffort(env: Record<string, string | undefined>): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(env, 'REELDEMO_AI_REASONING_EFFORT')) {
    return 'low';
  }
  const raw = env.REELDEMO_AI_REASONING_EFFORT;
  if (raw === undefined) return 'low';
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  return trimmed;
}

export interface ResolvedAiEnv {
  configured: boolean;
  config?: AiProviderConfig;
  source: 'env' | 'none';
}

/**
 * Read OpenAI-compatible provider settings from environment (never commit secrets).
 *
 * @example llama.cpp / MiniMax local server:
 * REELDEMO_AI_BASE_URL=http://127.0.0.1:8080/v1
 * REELDEMO_AI_MODEL=MiniMax-M3.1-Flash
 * REELDEMO_AI_API_KEY=optional-if-server-requires
 */
export function resolveAiProviderFromEnv(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>,
): ResolvedAiEnv {
  const baseUrl = env.REELDEMO_AI_BASE_URL?.trim();
  const model = env.REELDEMO_AI_MODEL?.trim();
  if (!baseUrl || !model) {
    return { configured: false, source: 'none' };
  }

  return {
    configured: true,
    source: 'env',
    config: {
      ...EXAMPLE_LOCAL_COMPATIBLE_CONFIG,
      baseUrl,
      model,
      apiKeyEnvVar: env.REELDEMO_AI_API_KEY_ENV?.trim() || 'REELDEMO_AI_API_KEY',
      timeoutMs: env.REELDEMO_AI_TIMEOUT_MS ? Number(env.REELDEMO_AI_TIMEOUT_MS) : undefined,
      maxRetries: env.REELDEMO_AI_MAX_RETRIES ? Number(env.REELDEMO_AI_MAX_RETRIES) : undefined,
      maxTokens: parseMaxTokens(env),
      reasoningEffort: parseReasoningEffort(env),
      responseFormat: parseAiResponseFormatMode(env.REELDEMO_AI_RESPONSE_FORMAT),
    },
  };
}

export const EXAMPLE_MINIMAX_LLAMACPP_ENV = `# OpenAI-compatible llama.cpp server with MiniMax M3.1-Flash
REELDEMO_AI_BASE_URL=http://127.0.0.1:8080/v1
REELDEMO_AI_MODEL=MiniMax-M3.1-Flash
# REELDEMO_AI_API_KEY=
# REELDEMO_AI_MAX_TOKENS=1024
# REELDEMO_AI_RESPONSE_FORMAT=json_object
# REELDEMO_AI_REASONING_EFFORT=low
`;