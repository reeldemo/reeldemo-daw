import type { AiProviderConfig } from './config.js';
import { resolveConfig } from './config.js';
import { AiProviderError } from './errors.js';
import type { ApiKeyProvider } from './key-provider.js';
import { fetchWithRetry } from './retry.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionRequest {
  messages: ChatMessage[];
  temperature?: number;
  stream?: boolean;
  response_format?:
    | { type: 'json_object' }
    | {
        type: 'json_schema';
        json_schema: {
          name: string;
          schema: Record<string, unknown>;
          strict?: boolean;
        };
      };
}

export interface ChatCompletionChoice {
  message: ChatMessage;
  finish_reason: string | null;
}

export interface ChatCompletionResponse {
  id: string;
  choices: ChatCompletionChoice[];
}

export interface ChatCompletionChunkDelta {
  role?: string;
  content?: string;
}

export interface ChatCompletionChunk {
  choices: Array<{
    delta: ChatCompletionChunkDelta;
    finish_reason: string | null;
  }>;
}

export interface OpenAiCompatibleClientOptions {
  config: AiProviderConfig;
  keyProvider: ApiKeyProvider;
  /** Inject fetch for tests. */
  fetch?: typeof fetch;
}

export class OpenAiCompatibleClient {
  private readonly config: ReturnType<typeof resolveConfig>;
  private readonly keyProvider: ApiKeyProvider;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OpenAiCompatibleClientOptions) {
    this.config = resolveConfig(options.config);
    this.keyProvider = options.keyProvider;
    this.fetchImpl = options.fetch ?? fetch;
  }

  getResponseFormat() {
    return this.config.responseFormat;
  }

  getSketchTemperature() {
    return this.config.sketchTemperature;
  }

  async chatCompletion(
    request: ChatCompletionRequest,
    signal?: AbortSignal,
  ): Promise<ChatCompletionResponse> {
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/chat/completions`;
    const headers = await this.buildHeaders();
    const { response_format, ...rest } = request;
    const body: Record<string, unknown> = {
      model: this.config.model,
      ...rest,
      stream: false,
      max_tokens: this.config.maxTokens,
    };
    if (response_format) {
      body.response_format = response_format;
    }
    if (this.config.reasoningEffort) {
      body.reasoning_effort = this.config.reasoningEffort;
    }

    const res = await fetchWithRetry(
      url,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      },
      {
        maxRetries: this.config.maxRetries,
        signal: combineAbortSignals(signal, this.config.timeoutMs),
      },
      this.fetchImpl,
    );

    const text = await res.text();
    if (!res.ok) {
      throw new AiProviderError(
        `chat completion failed (${res.status}): ${text.slice(0, 500)}`,
        res.status,
      );
    }

    return JSON.parse(text) as ChatCompletionResponse;
  }

  async *chatCompletionStream(
    request: ChatCompletionRequest,
    signal?: AbortSignal,
  ): AsyncGenerator<string> {
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/chat/completions`;
    const headers = await this.buildHeaders();
    const body: Record<string, unknown> = {
      model: this.config.model,
      ...request,
      stream: true,
      max_tokens: this.config.maxTokens,
    };
    if (this.config.reasoningEffort) {
      body.reasoning_effort = this.config.reasoningEffort;
    }

    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: combineAbortSignals(signal, this.config.timeoutMs),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new AiProviderError(
        `chat completion stream failed (${res.status}): ${text.slice(0, 500)}`,
        res.status,
      );
    }

    if (!res.body) {
      throw new AiProviderError('chat completion stream: empty body');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newlineIndex = buffer.indexOf('\n');
        while (newlineIndex >= 0) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);
          newlineIndex = buffer.indexOf('\n');

          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') return;

          const chunk = JSON.parse(payload) as ChatCompletionChunk;
          const delta = chunk.choices[0]?.delta?.content;
          if (delta) yield delta;
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  /** Parse structured JSON from a non-streaming completion with `json_object` or schema mode. */
  async chatCompletionJson<T>(
    request: Omit<ChatCompletionRequest, 'stream'>,
    signal?: AbortSignal,
  ): Promise<T> {
    const response = await this.chatCompletion(
      {
        ...request,
        stream: false,
        response_format: request.response_format ?? { type: 'json_object' },
      },
      signal,
    );
    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new AiProviderError('chat completion returned no message content');
    }
    return JSON.parse(content) as T;
  }

  private async buildHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const key = await Promise.resolve(this.keyProvider.getApiKey());
    if (key) {
      headers.Authorization = `Bearer ${key}`;
    }
    return headers;
  }
}

function combineAbortSignals(userSignal?: AbortSignal, timeoutMs?: number): AbortSignal | undefined {
  if (!userSignal && !timeoutMs) return undefined;

  const controller = new AbortController();

  if (userSignal) {
    if (userSignal.aborted) {
      controller.abort(userSignal.reason);
    } else {
      userSignal.addEventListener('abort', () => controller.abort(userSignal.reason), { once: true });
    }
  }

  if (timeoutMs !== undefined) {
    setTimeout(() => {
      if (!controller.signal.aborted) {
        controller.abort(new DOMException('Request timed out', 'TimeoutError'));
      }
    }, timeoutMs);
  }

  return controller.signal;
}