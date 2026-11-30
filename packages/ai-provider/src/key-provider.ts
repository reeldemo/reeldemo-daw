/** Resolves API keys at runtime (env, OS keychain adapters, etc.). */
export interface ApiKeyProvider {
  /** Returns null when no key is configured (valid for local servers). */
  getApiKey(): Promise<string | null> | string | null;
}

export class EnvApiKeyProvider implements ApiKeyProvider {
  constructor(private readonly envVar = 'REELDEMO_AI_API_KEY') {}

  getApiKey(): string | null {
    const value = process.env[this.envVar];
    if (value === undefined || value.trim() === '') return null;
    return value;
  }
}

/** Always returns null — for OpenAI-compatible servers that do not require auth. */
export class NoApiKeyProvider implements ApiKeyProvider {
  getApiKey(): null {
    return null;
  }
}