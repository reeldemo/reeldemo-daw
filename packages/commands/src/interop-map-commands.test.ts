import {
  SCHEMA_V2_VERSION,
  createEmptyProject,
  defaultTrackFields,
  parseProject,
  serializeProject,
  type WireV2Project,
} from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import type { Command } from './commands.js';
import { executeCommand } from './execute.js';

const ACTOR = { kind: 'user' as const, id: 'u1', displayName: 'Test' };

function cmd<T extends Command['type']>(
  type: T,
  payload: Extract<Command, { type: T }>['payload'],
): Extract<Command, { type: T }> {
  return { type, actor: ACTOR, payload } as Extract<Command, { type: T }>;
}

describe('schema v3 map commands', () => {
  it('round-trips v3 project JSON with maps and markers', () => {
    const project = createEmptyProject('Maps');
    executeCommand(
      project,
      cmd('add_tempo_event', { positionBeat: 8, bpm: 90 }),
    );
    executeCommand(
      project,
      cmd('add_marker', { name: 'Drop', positionBeat: 16, color: '#f80' }),
    );
    const json = serializeProject(project);
    const loaded = parseProject(json);
    expect(loaded.schemaVersion).toBe(3);
    expect(loaded.tempoMap).toHaveLength(2);
    expect(loaded.markers[0].name).toBe('Drop');
  });

  it('migrates v2 JSON without data loss', () => {
    const v2: WireV2Project = {
      schemaVersion: SCHEMA_V2_VERSION,
      id: 'proj_v2',
      name: 'V2',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      tempo: 128,
      timeSignature: { numerator: 3, denominator: 4 },
      tracks: [
        {
          id: 't1',
          name: 'Synth',
          type: 'synth',
          color: '#111',
          muted: false,
          solo: false,
          volume: 1,
          pan: 0,
          instrument: defaultTrackFields('Synth', 'synth').instrument,
          clipIds: [],
        },
      ],
      clips: {},
    };
    const loaded = parseProject(JSON.stringify({ project: v2 }));
    expect(loaded.schemaVersion).toBe(3);
    expect(loaded.tempo).toBe(128);
    expect(loaded.timeSignature).toEqual({ numerator: 3, denominator: 4 });
    expect(loaded.tempoMap[0].bpm).toBe(128);
  });

  it('create_audio_track adds type audio track', () => {
    const project = createEmptyProject();
    executeCommand(project, cmd('create_audio_track', { name: 'Vocals' }));
    expect(project.tracks[0].type).toBe('audio');
  });
});