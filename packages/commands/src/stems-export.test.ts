import { Buffer } from 'node:buffer';

import {
  addClip,
  addTrack,
  createEmptyProject,
  createId,
  defaultTrackFields,
  TrialLicenseGate,
} from '@reeldemo/core';
import { readWavSampleRate, wavIsRiff } from '@reeldemo/audio';
import { defaultMockEnginePath, NativeRenderEngine } from '@reeldemo/native-engine';
import { describe, expect, it } from 'vitest';

import { DawSession } from './session.js';

function sessionWithStemsTracks() {
  const future = new Date();
  future.setDate(future.getDate() + 7);
  const engine = new NativeRenderEngine({
    binaryPath: defaultMockEnginePath(),
    pingIntervalMs: 120_000,
  });
  const session = new DawSession(createEmptyProject('Stems'), {
    license: new TrialLicenseGate(future.toISOString()),
    renderEngine: engine,
  });
  const project = session.getProject();
  for (const [name, pitch, muted] of [
    ['Drums', 60, false],
    ['Bass', 48, false],
    ['Muted', 55, true],
  ] as const) {
    const track = addTrack(project, {
      id: createId('trk'),
      name,
      color: '#888',
      muted,
      solo: false,
      volume: 1,
      ...defaultTrackFields(name, 'synth'),
    });
    addClip(project, {
      id: createId('clip'),
      name: `${name} clip`,
      kind: 'midi',
      trackId: track.id,
      startBeat: 0,
      lengthBeats: 4,
      notes: [
        {
          id: createId('note'),
          pitch,
          startBeat: 0,
          durationBeats: 2,
          velocity: 100,
        },
      ],
    });
  }
  return session;
}

describe('export_stems session API', () => {
  it('returns N-1 stems when one track is muted', async () => {
    const session = sessionWithStemsTracks();
    await session.connectRenderEngine();
    const out = await session.exportStems({ bitDepth: 16 });
    expect(out.files).toHaveLength(2);
    expect(out.skippedMutedTrackIds).toHaveLength(1);
    const sampleRate = readWavSampleRate(
      new Uint8Array(Buffer.from(out.files[0]!.data, 'base64')),
    );
    for (const file of out.files) {
      const wav = new Uint8Array(Buffer.from(file.data, 'base64'));
      expect(wavIsRiff(wav)).toBe(true);
      expect(readWavSampleRate(wav)).toBe(sampleRate);
      expect(file.fileName).toMatch(/^\d{2} /);
    }
    await session.disconnectRenderEngine();
  });

  it('includes .mid payloads when includeMidi is true', async () => {
    const session = sessionWithStemsTracks();
    await session.connectRenderEngine();
    const out = await session.exportStems({ bitDepth: 16, includeMidi: true });
    expect(out.files.length).toBe(4);
    const mids = out.files.filter((f) => f.fileName.endsWith('.mid'));
    expect(mids).toHaveLength(2);
    await session.disconnectRenderEngine();
  });
});