import type { AiProviderConfig } from './config.js';
import { EXAMPLE_LOCAL_COMPATIBLE_CONFIG } from './config.js';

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
    },
  };
}

export const EXAMPLE_MINIMAX_LLAMACPP_ENV = `# OpenAI-compatible llama.cpp server with MiniMax M3.1-Flash
REELDEMO_AI_BASE_URL=http://127.0.0.1:8080/v1
REELDEMO_AI_MODEL=MiniMax-M3.1-Flash
# REELDEMO_AI_API_KEY=
`;