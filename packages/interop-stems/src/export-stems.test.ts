import { Buffer } from 'node:buffer';

import {
  addClip,
  addTrack,
  createEmptyProject,
  createId,
  defaultTrackFields,
} from '@reeldemo/core';
import { readWavDataByteLength, readWavSampleRate, wavIsRiff } from '@reeldemo/audio';
import { defaultMockEnginePath, NativeRenderEngine } from '@reeldemo/native-engine';
import { describe, expect, it } from 'vitest';

import { exportStems } from './export-stems.js';
import { projectRenderLengthSamples } from './project-length.js';

function projectWithTracks() {
  const project = createEmptyProject('Stems Test');
  const mkTrack = (
    name: string,
    pitch: number,
    type: 'synth' | 'drums' | 'bass' | 'audio' = 'synth',
    muted = false,
  ) => {
    const track = addTrack(project, {
      id: createId('trk'),
      name,
      color: '#888',
      muted,
      solo: false,
      volume: 1,
      ...defaultTrackFields(name, type),
    });
    if (type !== 'audio') {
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
    return track;
  };
  mkTrack('Drums', 60, 'drums');
  mkTrack('Bass', 48, 'bass');
  mkTrack('Keys', 72, 'synth');
  mkTrack('Muted Pad', 55, 'synth', true);
  mkTrack('Vox Audio', 0, 'audio');
  return project;
}

describe('exportStems', () => {
  it('renders one valid RIFF wav per non-muted MIDI track; skips audio until L4', async () => {
    const engine = new NativeRenderEngine({
      binaryPath: defaultMockEnginePath(),
      pingIntervalMs: 120_000,
    });
    await engine.connect();
    const project = projectWithTracks();
    const result = await exportStems(engine, project, { bitDepth: 16, tailSeconds: 0.5 });
    expect(result.files).toHaveLength(3);
    expect(result.skippedMutedTrackIds).toHaveLength(1);
    expect(result.skippedAudioTrackIds).toHaveLength(1);
    expect(result.skippedAudioTracks[0]?.trackName).toBe('Vox Audio');
    const sampleRate = readWavSampleRate(result.files[0]!.data);
    const expectedDataBytes = projectRenderLengthSamples(project, sampleRate, 0.5) * 4;
    const expectedRate = sampleRate;
    for (const file of result.files) {
      expect(wavIsRiff(file.data)).toBe(true);
      expect(file.fileName).toMatch(/^\d{2} /);
      expect(file.byteLength).toBeGreaterThan(44);
      expect(readWavSampleRate(file.data)).toBe(expectedRate);
      expect(readWavDataByteLength(file.data)).toBe(expectedDataBytes);
    }
    const lengths = result.files.map((f) => Buffer.from(f.data).readUInt32LE(40));
    expect(new Set(lengths).size).toBe(1);
    await engine.disconnect();
  });

  it('uses tempo map for render length when tempo changes mid-project', async () => {
    const engine = new NativeRenderEngine({
      binaryPath: defaultMockEnginePath(),
      pingIntervalMs: 120_000,
    });
    await engine.connect();
    const project = createEmptyProject('Tempo map');
    project.tempoMap.push({ id: 't1', positionBeat: 4, bpm: 60 });
    const track = addTrack(project, {
      id: createId('trk'),
      name: 'Lead',
      color: '#888',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('Lead', 'synth'),
    });
    addClip(project, {
      id: createId('clip'),
      name: 'Clip',
      kind: 'midi',
      trackId: track.id,
      startBeat: 0,
      lengthBeats: 8,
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
    const result = await exportStems(engine, project, { bitDepth: 16 });
    expect(result.files).toHaveLength(1);
    const wav = result.files[0]!.data;
    const sr = readWavSampleRate(wav);
    expect(readWavDataByteLength(wav)).toBe(projectRenderLengthSamples(project, sr, 0) * 4);
    await engine.disconnect();
  });

  it('adds per-track .mid files when includeMidi is set', async () => {
    const engine = new NativeRenderEngine({
      binaryPath: defaultMockEnginePath(),
      pingIntervalMs: 120_000,
    });
    await engine.connect();
    const project = projectWithTracks();
    const result = await exportStems(engine, project, { bitDepth: 16, includeMidi: true });
    expect(result.files).toHaveLength(6);
    const mids = result.files.filter((f) => f.fileName.endsWith('.mid'));
    expect(mids).toHaveLength(3);
    for (const file of mids) {
      expect(file.mimeType).toBe('audio/midi');
      expect(file.fileName).toMatch(/^\d{2} .+\.mid$/);
      const header = Buffer.from(file.data.subarray(0, 4)).toString('ascii');
      expect(header).toBe('MThd');
    }
    await engine.disconnect();
  });
});