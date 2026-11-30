import { createEmptyProject, defaultTrackFields } from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import type { Command } from './commands.js';
import { createCommandBus, dispatch, getProject, undo } from './bus.js';
import { executeCommand } from './execute.js';

const USER: Command['actor'] = { kind: 'user', id: 'u1', displayName: 'You' };

describe('track instrument and pan commands', () => {
  it('set_track_instrument updates preset and merges params', () => {
    const project = createEmptyProject();
    executeCommand(project, {
      type: 'create_track',
      actor: USER,
      payload: { trackId: 'trk_1', name: 'Keys', type: 'synth' },
    });
    executeCommand(project, {
      type: 'set_track_instrument',
      actor: USER,
      payload: {
        trackId: 'trk_1',
        presetId: 'synth.basic',
        params: { cutoff: 0.5 },
      },
    });
    const track = project.tracks[0];
    expect(track.instrument.presetId).toBe('synth.basic');
    expect(track.instrument.params.cutoff).toBe(0.5);
  });

  it('set_track_pan updates pan', () => {
    const project = createEmptyProject();
    executeCommand(project, {
      type: 'create_track',
      actor: USER,
      payload: { trackId: 'trk_1', name: 'Keys', type: 'synth' },
    });
    executeCommand(project, {
      type: 'set_track_pan',
      actor: USER,
      payload: { trackId: 'trk_1', pan: -0.25 },
    });
    expect(project.tracks[0].pan).toBe(-0.25);
  });

  it('instrument and pan changes undo via command bus', () => {
    const bus = createCommandBus();
    dispatch(bus, {
      type: 'create_track',
      actor: USER,
      payload: { trackId: 'trk_1', name: 'Keys', type: 'synth' },
    });
    dispatch(bus, {
      type: 'set_track_pan',
      actor: USER,
      payload: { trackId: 'trk_1', pan: 0.5 },
    });
    expect(getProject(bus).tracks[0].pan).toBe(0.5);
    const undone = undo(bus);
    expect(undone?.tracks[0].pan).toBe(0);
  });

  it('create_track defaults instrument from type', () => {
    const project = createEmptyProject();
    executeCommand(project, {
      type: 'create_track',
      actor: USER,
      payload: { trackId: 'trk_d', name: 'Drums', type: 'drums' },
    });
    expect(project.tracks[0].instrument.presetId).toBe('drums.basic');
    expect(project.tracks[0]).toMatchObject(defaultTrackFields('Drums', 'drums'));
  });
});