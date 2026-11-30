import {
  createEmptyProject,
  addTrack,
  addClip,
  createId,
  defaultTrackFields,
} from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { MessageType } from './constants.js';
import { createFrameReader } from './codec.js';
import {
  decodeMessage,
  encodePing,
  encodePong,
  encodeRenderChunk,
  encodeRenderDone,
  encodeRenderRequest,
} from './messages.js';
import { projectToRenderRequest } from './sync.js';

const GOLDEN_PING = new Uint8Array([
  0x0c, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x2a, 0x00, 0x00, 0x00,
]);

const GOLDEN_PONG = new Uint8Array([
  0x0c, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x02, 0x00, 0x00, 0x00, 0x2a, 0x00, 0x00, 0x00,
]);

describe('engine protocol golden vectors', () => {
  it('Ping matches golden bytes', () => {
    expect(encodePing(42)).toEqual(GOLDEN_PING);
    const msg = decodeMessage(GOLDEN_PING);
    expect(msg.type).toBe(MessageType.Ping);
    if (msg.type === MessageType.Ping) expect(msg.correlationId).toBe(42);
  });

  it('Pong matches golden bytes', () => {
    expect(encodePong(42)).toEqual(GOLDEN_PONG);
  });

  it('RenderRequest round-trips through frame reader', () => {
    const project = createEmptyProject('Golden');
    addTrack(project, {
      id: 'trk-1',
      name: 'AI Lead',
      color: '#fff',
      muted: false,
      solo: false,
      volume: 0.8,
      ...defaultTrackFields('AI Lead', 'synth'),
    });
    addClip(project, {
      id: 'clip-1',
      name: 'Clip',
      kind: 'midi',
      trackId: 'trk-1',
      startBeat: 0,
      lengthBeats: 4,
      notes: [
        {
          id: createId('note'),
          pitch: 60,
          startBeat: 0,
          durationBeats: 1,
          velocity: 100,
        },
      ],
    });
    const request = projectToRenderRequest(project);
    const frame = encodeRenderRequest(request);
    const reader = createFrameReader();
    const messages = reader.push(frame);
    expect(messages).toHaveLength(1);
    expect(messages[0]?.type).toBe(MessageType.RenderRequest);
  });

  it('RenderChunk round-trip', () => {
    const pcm = Int16Array.from([0, 1000, -1000, 500]);
    const frame = encodeRenderChunk({ offsetSamples: 0, channels: 2, pcm16: pcm });
    const msg = decodeMessage(frame);
    expect(msg.type).toBe(MessageType.RenderChunk);
    if (msg.type === MessageType.RenderChunk) {
      expect(Array.from(msg.chunk.pcm16)).toEqual(Array.from(pcm));
    }
  });

  it('RenderDone golden length', () => {
    const frame = encodeRenderDone({ totalSamples: 1000, channels: 2 });
    expect(frame.byteLength).toBe(20);
    const decoded = decodeMessage(frame);
    expect(decoded.type).toBe(MessageType.RenderDone);
    if (decoded.type === MessageType.RenderDone) {
      expect(decoded.done.totalSamples).toBe(1000);
      expect(decoded.done.channels).toBe(2);
    }
  });
});