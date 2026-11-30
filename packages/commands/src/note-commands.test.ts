import {
  addClip,
  addTrack,
  createEmptyProject,
  historyPush,
  historyUndo,
  type Clip,
  type Track,
} from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import type { Command } from './commands.js';
import { createCommandBus, dispatch, getProject } from './bus.js';
import { executeCommand } from './execute.js';

const USER: Command['actor'] = { kind: 'user', id: 'u1', displayName: 'You' };

function demoClip(project: ReturnType<typeof createEmptyProject>): Clip {
  const track: Track = {
    id: 'trk_1',
    name: 'Keys',
    color: '#333',
    muted: false,
    solo: false,
    volume: 1,
    clipIds: [],
  };
  addTrack(project, track);
  const clip: Clip = {
    id: 'clp_1',
    name: 'Bars',
    kind: 'midi',
    trackId: track.id,
    startBeat: 0,
    lengthBeats: 4,
    notes: [
      {
        id: 'note_a',
        pitch: 60,
        startBeat: 0,
        durationBeats: 1,
        velocity: 100,
      },
    ],
  };
  addClip(project, clip);
  return clip;
}

describe('note commands', () => {
  it('add_note appends to clip', () => {
    const project = createEmptyProject();
    demoClip(project);
    const cmd: Command = {
      type: 'add_note',
      actor: USER,
      payload: {
        clipId: 'clp_1',
        note: { pitch: 62, startBeat: 1, durationBeats: 0.5, velocity: 90 },
      },
    };
    executeCommand(project, cmd);
    expect(project.clips.clp_1.notes).toHaveLength(2);
    expect(project.clips.clp_1.notes[1].pitch).toBe(62);
  });

  it('update_notes patches fields', () => {
    const project = createEmptyProject();
    demoClip(project);
    const cmd: Command = {
      type: 'update_notes',
      actor: USER,
      payload: {
        clipId: 'clp_1',
        updates: [{ id: 'note_a', pitch: 64, velocity: 110 }],
      },
    };
    executeCommand(project, cmd);
    const note = project.clips.clp_1.notes[0];
    expect(note.pitch).toBe(64);
    expect(note.velocity).toBe(110);
    expect(note.startBeat).toBe(0);
  });

  it('delete_notes removes by id', () => {
    const project = createEmptyProject();
    demoClip(project);
    executeCommand(project, {
      type: 'delete_notes',
      actor: USER,
      payload: { clipId: 'clp_1', noteIds: ['note_a'] },
    });
    expect(project.clips.clp_1.notes).toHaveLength(0);
  });

  it('quantize_clip snaps to grid', () => {
    const project = createEmptyProject();
    demoClip(project);
    project.clips.clp_1.notes[0].startBeat = 0.11;
    project.clips.clp_1.notes[0].durationBeats = 0.6;
    executeCommand(project, {
      type: 'quantize_clip',
      actor: USER,
      payload: { clipId: 'clp_1', gridBeats: 0.25 },
    });
    const note = project.clips.clp_1.notes[0];
    expect(note.startBeat).toBe(0);
    expect(note.durationBeats).toBe(0.5);
  });

  it('user note edits push undo history via bus', () => {
    const state = createCommandBus(createEmptyProject());
    const base = getProject(state);
    demoClip(base);
    historyPush(state.history, base);

    dispatch(state, {
      type: 'add_note',
      actor: USER,
      payload: {
        clipId: 'clp_1',
        note: { pitch: 55, startBeat: 2, durationBeats: 1, velocity: 80 },
      },
    });
    expect(getProject(state).clips.clp_1.notes).toHaveLength(2);

    historyUndo(state.history);
    expect(getProject(state).clips.clp_1.notes).toHaveLength(1);
  });
});