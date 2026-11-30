import { describe, expect, it, afterEach } from 'vitest';

import { OpenAiCompatibleClient } from './client.js';
import { generateSketch } from './generate-sketch.js';
import { NoApiKeyProvider } from './key-provider.js';
import { startMockOpenAiServer, type MockOpenAiServer } from './test/mock-openai-server.js';

describe('generateSketch', () => {
  let mock: MockOpenAiServer | undefined;

  afterEach(async () => {
    await mock?.close();
    mock = undefined;
  });

  it('returns validated stub sketch without network', async () => {
    const result = await generateSketch('lofi beat', { tempo: 90 }, { mode: 'stub' });
    expect(result.tracks.length).toBeGreaterThan(0);
    expect(result.clips[0]?.notes.length).toBeGreaterThan(0);
    expect(result.tempo).toBe(90);
  });

  it('parses client JSON via mock server', async () => {
    mock = await startMockOpenAiServer({
      onChatCompletion: () => ({
        mode: 'json',
        payload: {
          choices: [
            {
              message: {
                role: 'assistant',
                content: JSON.stringify({
                  summary: 'from mock',
                  tracks: [{ id: 't1', name: 'Pad', color: '#fff', type: 'synth', presetId: 'synth.basic' }],
                  clips: [
                    {
                      id: 'c1',
                      name: 'Pad clip',
                      kind: 'midi',
                      trackId: 't1',
                      startBeat: 0,
                      lengthBeats: 4,
                      notes: [{ pitch: 60, startBeat: 0, durationBeats: 1, velocity: 80 }],
                    },
                  ],
                }),
              },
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

    const result = await generateSketch(
      'ambient pad',
      {},
      { mode: 'client', client },
    );
    expect(result.summary).toBe('from mock');
    expect(result.tracks[0]?.name).toBe('Pad');
  });
});