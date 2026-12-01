export type AiTargetKind = 'reeldemo-cloud' | 'openai-compatible';

/** Non-secret configuration committed to the repo. */
export interface AiProviderConfig {
  target: AiTargetKind;
  /** Chat-completions base URL (include `/v1` when the server expects it). */
  baseUrl: string;
  /** Model id as required by the upstream server — never a baked-in default in code. */
  model: string;
  timeoutMs?: number;
  maxRetries?: number;
  /** Cap completion tokens (reasoning models can otherwise run until timeout). */
  maxTokens?: number;
  /**
   * OpenAI-compatible reasoning effort (`low` | `medium` | `high`).
   * Omit from the HTTP body when unset (e.g. env explicitly cleared).
   */
  reasoningEffort?: string;
  /** Env var name for optional API key (defaults to `REELDEMO_AI_API_KEY`). */
  apiKeyEnvVar?: string;
  /** OpenAI-compatible response_format mode (default json_object). */
  responseFormat?: AiResponseFormatMode;
  /** Sampling temperature for sketch completions (default 0.4). */
  sketchTemperature?: number;
}

export type AiResponseFormatMode = 'json_schema' | 'json_object' | 'none';

/** Placeholder Reeldemo cloud endpoint — not a live service in M1. */
export const REELDEMO_CLOUD_PLACEHOLDER_BASE_URL =
  'https://cloud.reeldemo.example/openai/v1';

/**
 * Example only — not used as a runtime default. Copy and adjust per deployment.
 * @example
 * ```ts
 * const config: AiProviderConfig = { ...EXAMPLE_LOCAL_COMPATIBLE_CONFIG, model: 'my-local-model' };
 * ```
 */
export const EXAMPLE_REELDEMO_CLOUD_CONFIG: Omit<AiProviderConfig, 'model'> = {
  target: 'reeldemo-cloud',
  baseUrl: REELDEMO_CLOUD_PLACEHOLDER_BASE_URL,
  timeoutMs: 120_000,
  maxRetries: 3,
};

/**
 * Example for llama.cpp, Ollama, vLLM, or any OpenAI-compatible local server.
 * @example model: `llama3` (Ollama) — set explicitly in your app config
 */
export const EXAMPLE_LOCAL_COMPATIBLE_CONFIG: Omit<AiProviderConfig, 'model'> = {
  target: 'openai-compatible',
  baseUrl: 'http://127.0.0.1:8080/v1',
  timeoutMs: 300_000,
  maxRetries: 2,
};

/** Default fits compact 2-track × 4-bar tuples with headroom (override via REELDEMO_AI_MAX_TOKENS). */
export const DEFAULT_AI_MAX_TOKENS = 1024;

export const DEFAULT_SKETCH_TEMPERATURE = 0.4;

export function resolveConfig(config: AiProviderConfig): Required<
  Pick<
    AiProviderConfig,
    'timeoutMs' | 'maxRetries' | 'apiKeyEnvVar' | 'maxTokens' | 'responseFormat' | 'sketchTemperature'
  >
> &
  AiProviderConfig {
  return {
    ...config,
    timeoutMs: config.timeoutMs ?? 120_000,
    maxRetries: config.maxRetries ?? 3,
    maxTokens: config.maxTokens ?? DEFAULT_AI_MAX_TOKENS,
    apiKeyEnvVar: config.apiKeyEnvVar ?? 'REELDEMO_AI_API_KEY',
    responseFormat: config.responseFormat ?? 'json_object',
    sketchTemperature: config.sketchTemperature ?? DEFAULT_SKETCH_TEMPERATURE,
  };
}

export function parseAiResponseFormatMode(raw: string | undefined): AiResponseFormatMode {
  const v = raw?.trim().toLowerCase();
  if (v === 'json_schema' || v === 'json_object' || v === 'none') return v;
  return 'json_object';
}