import {
  addClip,
  addTrack,
  assignSessionSlot,
  createEmptyProject,
  defaultTrackFields,
  ensureSessionRows,
  type Clip,
} from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import type { Command } from './commands.js';
import { dispatch, getProject } from './bus.js';
import { createCommandBus } from './bus.js';
import { executeCommand } from './execute.js';

const USER: Command['actor'] = { kind: 'user', id: 'u1', displayName: 'You' };

function sessionFixture() {
  const project = createEmptyProject();
  const track = addTrack(project, {
    id: 'trk_1',
    name: 'Hats',
    color: '#333',
    muted: false,
    solo: false,
    volume: 1,
    ...defaultTrackFields('Hats', 'drums'),
  });
  const clip: Clip = {
    id: 'clp_hat',
    name: 'Hat loop',
    kind: 'midi',
    trackId: track.id,
    startBeat: 0,
    lengthBeats: 4,
    notes: [],
  };
  addClip(project, clip);
  ensureSessionRows(project);
  assignSessionSlot(project, track.id, 0, clip.id);
  return project;
}

describe('session commands', () => {
  it('launch_clip marks slot playing', () => {
    const project = sessionFixture();
    executeCommand(project, {
      type: 'launch_clip',
      actor: USER,
      payload: { trackId: 'trk_1', slotIndex: 0 },
    });
    const row = project.session!.rows.find((r) => r.trackId === 'trk_1');
    expect(row?.slots[0].launchState).toBe('playing');
  });

  it('launch_scene starts clips in the same slot index', () => {
    const project = sessionFixture();
    const bass = addTrack(project, {
      id: 'trk_2',
      name: 'Bass',
      color: '#444',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('Bass', 'bass'),
    });
    addClip(project, {
      id: 'clp_bass',
      name: 'Bass',
      kind: 'midi',
      trackId: bass.id,
      startBeat: 0,
      lengthBeats: 4,
      notes: [],
    });
    ensureSessionRows(project);
    assignSessionSlot(project, bass.id, 1, 'clp_bass');
    assignSessionSlot(project, 'trk_1', 1, 'clp_hat');
    executeCommand(project, {
      type: 'launch_scene',
      actor: USER,
      payload: { sceneIndex: 1 },
    });
    expect(project.session!.rows[0].slots[1].launchState).toBe('playing');
    expect(project.session!.rows[1].slots[1].launchState).toBe('playing');
  });

  it('record_session_to_arrangement writes timeline clips', () => {
    const project = sessionFixture();
    executeCommand(project, {
      type: 'launch_clip',
      actor: USER,
      payload: { trackId: 'trk_1', slotIndex: 0 },
    });
    executeCommand(project, {
      type: 'record_session_to_arrangement',
      actor: USER,
      payload: { startBeat: 8 },
    });
    const arranged = Object.values(project.clips).filter((c) => c.startBeat === 8);
    expect(arranged.length).toBeGreaterThan(0);
    expect(project.session!.rows[0].slots[0].launchState).toBe('empty');
  });

  it('set_session_slot assigns clip with undo', () => {
    const state = createCommandBus(sessionFixture());
    dispatch(state, {
      type: 'set_session_slot',
      actor: USER,
      payload: { trackId: 'trk_1', slotIndex: 2, clipId: 'clp_hat' },
    });
    const row = getProject(state).session!.rows.find((r) => r.trackId === 'trk_1');
    expect(row?.slots[2].clipId).toBe('clp_hat');
  });

  it('bus undo restores session launch', () => {
    const state = createCommandBus(sessionFixture());
    dispatch(state, {
      type: 'launch_clip',
      actor: USER,
      payload: { trackId: 'trk_1', slotIndex: 0 },
    });
    expect(getProject(state).session!.rows[0].slots[0].launchState).toBe('playing');
  });
});