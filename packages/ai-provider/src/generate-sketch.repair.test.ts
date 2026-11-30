import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it, afterEach } from 'vitest';

import { OpenAiCompatibleClient } from './client.js';
import { generateSketch, SketchGenerationError } from './generate-sketch.js';
import { NoApiKeyProvider } from './key-provider.js';
import { startMockOpenAiServer, type MockOpenAiServer } from './test/mock-openai-server.js';

const fixture = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'test/fixtures/tribal-sketch.json'), 'utf8'),
);

describe('generateSketch repair', () => {
  let mock: MockOpenAiServer | undefined;

  afterEach(async () => {
    await mock?.close();
    mock = undefined;
  });

  it('retries once after invalid JSON shape', async () => {
    let calls = 0;
    mock = await startMockOpenAiServer({
      onChatCompletion: () => {
        calls += 1;
        if (calls === 1) {
          return {
            mode: 'json',
            payload: {
              choices: [
                {
                  message: {
                    role: 'assistant',
                    content: JSON.stringify({ summary: 'bad', tracks: [], clips: 'nope' }),
                  },
                  finish_reason: 'stop',
                },
              ],
            },
          };
        }
        return {
          mode: 'json',
          payload: {
            choices: [{ message: { role: 'assistant', content: JSON.stringify(fixture) }, finish_reason: 'stop' }],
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
      },
      keyProvider: new NoApiKeyProvider(),
    });

    const result = await generateSketch('tribal', {}, { mode: 'client', client });
    expect(calls).toBe(2);
    expect(result.clips.length).toBeGreaterThan(1);
  });

  it('normalizes top-level array without a repair call', async () => {
    let calls = 0;
    mock = await startMockOpenAiServer({
      onChatCompletion: () => {
        calls += 1;
        return {
          mode: 'json',
          payload: {
            choices: [
              {
                message: { role: 'assistant', content: JSON.stringify(fixture.clips) },
                finish_reason: 'stop',
              },
            ],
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
      },
      keyProvider: new NoApiKeyProvider(),
    });

    const result = await generateSketch('tribal', {}, { mode: 'client', client });
    expect(calls).toBe(1);
    expect(result.clips.length).toBe(fixture.clips.length);
  });

  it('retries once when nested tracks lift to zero notes', async () => {
    let calls = 0;
    mock = await startMockOpenAiServer({
      onChatCompletion: () => {
        calls += 1;
        if (calls === 1) {
          return {
            mode: 'json',
            payload: {
              choices: [
                {
                  message: {
                    role: 'assistant',
                    content: JSON.stringify([
                      { id: 'trk_empty', name: 'Empty', color: '#000', clips: [] },
                    ]),
                  },
                  finish_reason: 'stop',
                },
              ],
            },
          };
        }
        return {
          mode: 'json',
          payload: {
            choices: [{ message: { role: 'assistant', content: JSON.stringify(fixture) }, finish_reason: 'stop' }],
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
      },
      keyProvider: new NoApiKeyProvider(),
    });

    const result = await generateSketch('tribal', {}, { mode: 'client', client });
    expect(calls).toBe(2);
    expect(result.clips.some((c) => c.notes.length > 0)).toBe(true);
  });

  it('fails cleanly after repair exhaustion', async () => {
    mock = await startMockOpenAiServer({
      onChatCompletion: () => ({
        mode: 'json',
        payload: {
          choices: [
            {
              message: { role: 'assistant', content: JSON.stringify({ summary: 'x', tracks: [], clips: null }) },
              finish_reason: 'stop',
            },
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

    await expect(generateSketch('bad', {}, { mode: 'client', client })).rejects.toBeInstanceOf(
      SketchGenerationError,
    );
  });
});