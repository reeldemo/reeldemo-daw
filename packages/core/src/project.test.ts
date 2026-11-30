import { describe, expect, it } from 'vitest';

import {
  addClip,
  addTrack,
  createEmptyProject,
  defaultTrackFields,
  parseProject,
  quantizeMidiNotes,
  serializeProject,
  writeNotes,
} from './project.js';

describe('project model', () => {
  it('serialises with schema version', () => {
    const p = createEmptyProject('Test');
    const track = addTrack(p, {
      id: 't1',
      name: 'Drums',
      color: '#000',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('Drums', 'drums'),
    });
    addClip(p, {
      id: 'c1',
      name: 'Clip',
      kind: 'midi',
      trackId: track.id,
      startBeat: 0,
      lengthBeats: 4,
      notes: [],
    });
    const json = serializeProject(p);
    const round = parseProject(json);
    expect(round.schemaVersion).toBe(3);
    expect(round.tempoMap[0].bpm).toBe(120);
    expect(round.markers).toEqual([]);
    expect(round.tracks).toHaveLength(1);
    expect(round.clips.c1?.name).toBe('Clip');
  });

  it('writes MIDI notes to a clip', () => {
    const p = createEmptyProject();
    const track = addTrack(p, {
      id: 't1',
      name: 'Bass',
      color: '#fff',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('Bass', 'bass'),
    });
    addClip(p, {
      id: 'c1',
      name: 'Bass',
      kind: 'midi',
      trackId: track.id,
      startBeat: 0,
      lengthBeats: 4,
      notes: [],
    });
    writeNotes(p, 'c1', [
      { id: 'n1', pitch: 36, startBeat: 0, durationBeats: 1, velocity: 100 },
    ]);
    const clip = p.clips.c1;
    expect(clip?.kind).toBe('midi');
    if (clip?.kind === 'midi') {
      expect(clip.notes).toHaveLength(1);
    }
  });

  it('quantizeMidiNotes snaps start and duration', () => {
    const notes = quantizeMidiNotes(
      [{ id: 'n1', pitch: 60, startBeat: 0.13, durationBeats: 0.9, velocity: 100 }],
      0.25,
    );
    expect(notes[0].startBeat).toBe(0.25);
    expect(notes[0].durationBeats).toBe(1);
  });
});