import { addClip, addTrack, createEmptyProject, defaultTrackFields } from './project.js';
import { assignClipsToFirstFreeScene, findFirstFreeSlotIndex } from './session-assign.js';
import { describe, expect, it } from 'vitest';

describe('session assign', () => {
  it('finds first free slot on track', () => {
    const project = createEmptyProject();
    const track = addTrack(project, {
      id: 'trk',
      name: 'Drums',
      color: '#333',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('Drums', 'drums'),
    });
    expect(findFirstFreeSlotIndex(project, track.id)).toBe(0);
  });

  it('fills first free scene after accept scenario', () => {
    const project = createEmptyProject();
    const drums = addTrack(project, {
      id: 'd',
      name: 'Drums',
      color: '#333',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('Drums', 'drums'),
    });
    const bass = addTrack(project, {
      id: 'b',
      name: 'Bass',
      color: '#444',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('Bass', 'bass'),
    });
    addClip(project, {
      id: 'c1',
      name: 'Beat',
      kind: 'midi',
      trackId: drums.id,
      startBeat: 0,
      lengthBeats: 4,
      notes: [],
    });
    addClip(project, {
      id: 'c2',
      name: 'Bass',
      kind: 'midi',
      trackId: bass.id,
      startBeat: 0,
      lengthBeats: 4,
      notes: [],
    });
    assignClipsToFirstFreeScene(project, ['c1', 'c2']);
    expect(project.session?.rows[0].slots[0].clipId).toBe('c1');
    expect(project.session?.rows[1].slots[0].clipId).toBe('c2');
  });
});