import { describe, expect, it } from 'vitest';

import {
  migrateV1ProjectToV2,
  migrateV2ProjectToV3,
  type WireV1Project,
  type WireV2Project,
} from './migrate.js';
import { SCHEMA_V2_VERSION } from './types.js';
import { parseProject, serializeProject } from './project.js';
import { LEGACY_PROJECT_SCHEMA_VERSION, PROJECT_SCHEMA_VERSION } from './types.js';

function v1Fixture(overrides?: Partial<WireV1Project>): WireV1Project {
  return {
    schemaVersion: LEGACY_PROJECT_SCHEMA_VERSION,
    id: 'proj_test',
    name: 'Legacy',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    tempo: 120,
    timeSignature: { numerator: 4, denominator: 4 },
    tracks: [
      {
        id: 'trk_drums',
        name: 'Drums',
        color: '#000',
        muted: false,
        solo: false,
        volume: 1,
        clipIds: ['clp_midi', 'clp_audio'],
        type: 'drums',
      },
      {
        id: 'trk_synth',
        name: 'Lead',
        color: '#111',
        muted: false,
        solo: false,
        volume: 0.8,
        clipIds: [],
      },
    ],
    clips: {
      clp_midi: {
        id: 'clp_midi',
        name: 'Hat pattern',
        kind: 'midi',
        trackId: 'trk_drums',
        startBeat: 0,
        lengthBeats: 4,
        notes: [{ id: 'n1', pitch: 42, startBeat: 0, durationBeats: 0.25, velocity: 100 }],
      },
      clp_audio: {
        id: 'clp_audio',
        name: 'Loop',
        kind: 'audio',
        trackId: 'trk_drums',
        startBeat: 4,
        lengthBeats: 8,
        notes: [],
      },
    },
    ...overrides,
  };
}

describe('migrateV1ProjectToV2', () => {
  it('adds pan, instrument from track type, and audio clip fields', () => {
    const migrated = migrateV1ProjectToV2(v1Fixture());
    expect(migrated.schemaVersion).toBe(SCHEMA_V2_VERSION);
    const drums = migrated.tracks.find((t) => t.id === 'trk_drums');
    expect(drums?.pan).toBe(0);
    expect(drums?.instrument.presetId).toBe('drums.basic');
  });

  it('infers track type from name when type is absent', () => {
    const migrated = migrateV1ProjectToV2(
      v1Fixture({
        tracks: [
          {
            id: 'trk_bass',
            name: 'Sub Bass',
            color: '#222',
            muted: false,
            solo: false,
            volume: 1,
            clipIds: [],
          },
        ],
        clips: {},
      }),
    );
    const bass = migrated.tracks[0];
    expect(bass.type).toBe('bass');
    expect(bass.instrument.presetId).toBe('bass.basic');
  });

  it('migrateV2ProjectToV3 adds tempo/time signature maps and markers', () => {
    const v2 = migrateV1ProjectToV2(v1Fixture());
    const v3 = migrateV2ProjectToV3(v2);
    expect(v3.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect(v3.tempoMap).toHaveLength(1);
    expect(v3.tempoMap[0].positionBeat).toBe(0);
    expect(v3.tempoMap[0].bpm).toBe(120);
    expect(v3.timeSignatureMap[0].positionBar).toBe(0);
    expect(v3.markers).toEqual([]);
    expect(v3.tracks).toHaveLength(v2.tracks.length);
  });

  it('parseProject loads v1 JSON and upgrades to v3', () => {
    const json = JSON.stringify({ project: v1Fixture() });
    const project = parseProject(json);
    expect(project.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    const audio = project.clips.clp_audio;
    expect(audio.kind).toBe('audio');
    if (audio.kind === 'audio') {
      expect(audio.sourcePath).toBe('');
      expect(audio.offsetSamples).toBe(0);
      expect(audio.gain).toBe(1);
      expect(audio.lengthSamples).toBeGreaterThan(0);
    }
    const round = parseProject(serializeProject(project));
    expect(round.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
  });

  it('parseProject upgrades v2 wire JSON to v3', () => {
    const v2: WireV2Project = migrateV1ProjectToV2(v1Fixture());
    const json = JSON.stringify({ project: v2 });
    const loaded = parseProject(json);
    expect(loaded.schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect(loaded.tempo).toBe(120);
    expect(loaded.clips.clp_midi?.kind).toBe('midi');
    const round = parseProject(serializeProject(loaded));
    expect(round.tempoMap).toEqual(loaded.tempoMap);
  });
});