import { describe, expect, it, afterEach } from 'vitest';

import { OpenAiCompatibleClient } from './client.js';
import { NoApiKeyProvider } from './key-provider.js';
import { startMockOpenAiServer, type MockOpenAiServer } from './test/mock-openai-server.js';

describe('OpenAiCompatibleClient', () => {
  let mock: MockOpenAiServer | undefined;

  afterEach(async () => {
    await mock?.close();
    mock = undefined;
  });

  it('sends max_tokens and reasoning_effort from config', async () => {
    let seenBody: Record<string, unknown> | undefined;
    mock = await startMockOpenAiServer({
      onChatCompletion: (body) => {
        seenBody = body;
        return {
          mode: 'json',
          payload: {
            choices: [{ message: { role: 'assistant', content: '{}' }, finish_reason: 'stop' }],
          },
        };
      },
    });

    const client = new OpenAiCompatibleClient({
      config: {
        target: 'openai-compatible',
        baseUrl: mock.baseUrl,
        model: 'test-model',
        maxRetries: 0,
        timeoutMs: 5_000,
        maxTokens: 768,
        reasoningEffort: 'low',
      },
      keyProvider: new NoApiKeyProvider(),
    });

    await client.chatCompletion({ messages: [{ role: 'user', content: 'hi' }] });
    expect(seenBody?.max_tokens).toBe(768);
    expect(seenBody?.reasoning_effort).toBe('low');
  });

  it('completes chat with JSON payload', async () => {
    mock = await startMockOpenAiServer({
      onChatCompletion: () => ({
        mode: 'json',
        payload: {
          id: '1',
          choices: [
            { message: { role: 'assistant', content: 'hello' }, finish_reason: 'stop' },
          ],
        },
      }),
    });

    const client = new OpenAiCompatibleClient({
      config: {
        target: 'openai-compatible',
        baseUrl: mock.baseUrl,
        model: 'test-model',
        maxRetries: 0,
        timeoutMs: 5_000,
      },
      keyProvider: new NoApiKeyProvider(),
    });

    const res = await client.chatCompletion({
      messages: [{ role: 'user', content: 'hi' }],
    });
    expect(res.choices[0]?.message.content).toBe('hello');
  });

  it('streams delta chunks', async () => {
    mock = await startMockOpenAiServer({
      onChatCompletion: (body) => {
        if (body.stream) {
          return { mode: 'stream', chunks: ['He', 'llo'] };
        }
        return { mode: 'json', payload: { choices: [] } };
      },
    });

    const client = new OpenAiCompatibleClient({
      config: {
        target: 'openai-compatible',
        baseUrl: mock.baseUrl,
        model: 'test-model',
        timeoutMs: 5_000,
      },
      keyProvider: new NoApiKeyProvider(),
    });

    const parts: string[] = [];
    for await (const delta of client.chatCompletionStream({
      messages: [{ role: 'user', content: 'hi' }],
    })) {
      parts.push(delta);
    }
    expect(parts.join('')).toBe('Hello');
  });

  it('retries on 503 then succeeds', async () => {
    mock = await startMockOpenAiServer({
      onChatCompletion: () => ({
        mode: 'json',
        payload: {
          choices: [{ message: { role: 'assistant', content: 'ok' }, finish_reason: 'stop' }],
        },
      }),
    });

    const realFetch = fetch;
    let fetchCalls = 0;
    const client = new OpenAiCompatibleClient({
      config: {
        target: 'openai-compatible',
        baseUrl: mock.baseUrl,
        model: 'test-model',
        maxRetries: 2,
        timeoutMs: 5_000,
      },
      keyProvider: new NoApiKeyProvider(),
      fetch: async (input, init) => {
        fetchCalls += 1;
        if (fetchCalls === 1) {
          return new Response('unavailable', { status: 503 });
        }
        return realFetch(input, init);
      },
    });

    const res = await client.chatCompletion({ messages: [{ role: 'user', content: 'x' }] });
    expect(res.choices[0]?.message.content).toBe('ok');
    expect(fetchCalls).toBe(2);
  });

  it('cancels via AbortSignal', async () => {
    mock = await startMockOpenAiServer();

    const client = new OpenAiCompatibleClient({
      config: {
        target: 'openai-compatible',
        baseUrl: mock.baseUrl,
        model: 'test-model',
        timeoutMs: 5_000,
        maxRetries: 0,
      },
      keyProvider: new NoApiKeyProvider(),
    });

    const ac = new AbortController();
    ac.abort();
    await expect(
      client.chatCompletion({ messages: [{ role: 'user', content: 'x' }] }, ac.signal),
    ).rejects.toThrow();
  });
});