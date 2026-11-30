import { createHash } from 'node:crypto';

import {
  addClip,
  addTrack,
  createEmptyProject,
  createId,
  defaultTrackFields,
} from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { NativeRenderEngine } from './native-render-engine.js';

const engineBinary = process.env.REELDEMO_ENGINE_BINARY?.trim() ?? '';

function projectWithChord(rootMidi: number) {
  const project = createEmptyProject(`integration-${rootMidi}`);
  const track = addTrack(project, {
    id: 't1',
    name: 'Keys',
    color: '#48f',
    muted: false,
    solo: false,
    volume: 1,
    ...defaultTrackFields('Keys', 'synth'),
  });
  addClip(project, {
    id: 'c1',
    name: 'Clip',
    kind: 'midi',
    trackId: track.id,
    startBeat: 0,
    lengthBeats: 4,
    notes: [
      {
        id: createId('note-a'),
        pitch: rootMidi,
        startBeat: 0,
        durationBeats: 4,
        velocity: 100,
      },
      {
        id: createId('note-b'),
        pitch: rootMidi + 4,
        startBeat: 0,
        durationBeats: 4,
        velocity: 100,
      },
      {
        id: createId('note-c'),
        pitch: rootMidi + 7,
        startBeat: 0,
        durationBeats: 4,
        velocity: 100,
      },
    ],
  });
  return project;
}

function pcmSha256(samples: Int16Array): string {
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  return createHash('sha256').update(bytes).digest('hex');
}

function rmsPcm16(samples: Int16Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    sum += s * s;
  }
  return samples.length === 0 ? 0 : Math.sqrt(sum / samples.length);
}

function peakPcm16(samples: Int16Array): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    peak = Math.max(peak, Math.abs(samples[i]!));
  }
  return peak;
}

/** Loud render at engine pin 61ee006 (PR #3); self-hosted CI peaks ~28k PCM16. */
const MIN_PEAK_PCM16 = 10_000;
const MAX_PEAK_PCM16 = 32_766;

describe.runIf(engineBinary.length > 0)('NativeRenderEngine (real li binary)', () => {
  it('renders two projects of equal length with distinct non-silent deterministic PCM', async () => {
    const engine = new NativeRenderEngine({
      binaryPath: engineBinary,
      renderTimeoutMs: 120_000,
    });
    await engine.connect();
    expect(engine.isStubRender()).toBe(false);
    expect(engine.isMockRender()).toBe(false);
    expect(engine.getNativeBackend()).toBe('native-file');

    const projectA = projectWithChord(60);
    const projectB = projectWithChord(72);

    const renderA1 = await engine.renderProjectOffline(projectA, 'int16');
    const renderA2 = await engine.renderProjectOffline(projectA, 'int16');
    const renderB = await engine.renderProjectOffline(projectB, 'int16');

    const framesA = (renderA1.samples as Int16Array).length / renderA1.channels;
    const framesB = (renderB.samples as Int16Array).length / renderB.channels;
    expect(framesA).toBe(framesB);
    expect(framesA).toBeGreaterThan(0);

    const hashA1 = pcmSha256(renderA1.samples as Int16Array);
    const hashA2 = pcmSha256(renderA2.samples as Int16Array);
    expect(hashA1).toBe(hashA2);

    const bytesA = new Uint8Array(
      (renderA1.samples as Int16Array).buffer,
      (renderA1.samples as Int16Array).byteOffset,
      (renderA1.samples as Int16Array).byteLength,
    );
    const bytesB = new Uint8Array(
      (renderB.samples as Int16Array).buffer,
      (renderB.samples as Int16Array).byteOffset,
      (renderB.samples as Int16Array).byteLength,
    );
    expect(Buffer.compare(Buffer.from(bytesA), Buffer.from(bytesB))).not.toBe(0);

    const rmsA = rmsPcm16(renderA1.samples as Int16Array);
    const rmsB = rmsPcm16(renderB.samples as Int16Array);
    const peakA = peakPcm16(renderA1.samples as Int16Array);
    const peakB = peakPcm16(renderB.samples as Int16Array);
    expect(rmsA).toBeGreaterThan(400);
    expect(rmsB).toBeGreaterThan(400);
    expect(peakA).toBeGreaterThan(MIN_PEAK_PCM16);
    expect(peakB).toBeGreaterThan(MIN_PEAK_PCM16);
    expect(peakA).toBeLessThanOrEqual(MAX_PEAK_PCM16);
    expect(peakB).toBeLessThanOrEqual(MAX_PEAK_PCM16);

    await engine.disconnect();
  }, 180_000);
});