import { describe, expect, it } from 'vitest';

import { RenderedBufferPlayer } from './rendered-buffer-player.js';

describe('RenderedBufferPlayer', () => {
  it('reports playhead frame at zero when stopped', () => {
    const player = new RenderedBufferPlayer();
    expect(player.getPlayheadFrame()).toBe(0);
  });

  it('accepts buffer payload', async () => {
    const player = new RenderedBufferPlayer();
    const frames = 1024;
    const pcm = new Int16Array(frames * 2);
    pcm.fill(1000);
    await player.setBuffer({
      sampleRate: 44_100,
      channels: 2,
      frameLength: frames,
      pcm: pcm.buffer,
    });
    expect(player.getPayload()?.frameLength).toBe(frames);
  });
});