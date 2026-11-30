import {
  addClip,
  addTrack,
  createEmptyProject,
  createId,
  defaultTrackFields,
} from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { defaultMockEnginePath } from './config.js';
import { NativeRenderEngine } from './native-render-engine.js';

describe('NativeRenderEngine', () => {
  it('renders via mock engine over stdio', async () => {
    const engine = new NativeRenderEngine({
      binaryPath: defaultMockEnginePath(),
      pingIntervalMs: 60_000,
    });
    await engine.connect();
    const project = createEmptyProject('Mock');
    const track = addTrack(project, {
      id: 't1',
      name: 'AI Keys',
      color: '#abc',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('AI Keys', 'synth'),
    });
    addClip(project, {
      id: 'c1',
      name: 'Clip',
      kind: 'midi',
      trackId: track.id,
      startBeat: 0,
      lengthBeats: 2,
      notes: [
        {
          id: createId('note'),
          pitch: 72,
          startBeat: 0,
          durationBeats: 1,
          velocity: 110,
        },
      ],
    });

    const result = await engine.renderProjectOffline(project, 'int16');
    expect(result.format).toBe('int16');
    expect(result.channels).toBe(2);
    expect(result.samples.length).toBeGreaterThan(0);
    await engine.disconnect();
  });

  it('falls back to stub when binary is missing', async () => {
    const engine = new NativeRenderEngine({ binaryPath: '/nonexistent/reeldemo-engine' });
    const project = createEmptyProject();
    const result = await engine.renderProjectOffline(project);
    expect(result.sampleRate).toBe(44_100);
    expect((result.samples as Int16Array).length).toBeGreaterThan(0);
  });
});