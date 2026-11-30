import {
  addClip,
  addTrack,
  createEmptyProject,
  createId,
  defaultTrackFields,
} from '@reeldemo/core';
import { describe, expect, it } from 'vitest';

import { DEFAULT_SAMPLE_RATE } from './constants.js';
import { projectToRenderRequest } from './sync.js';
import { beatsToSamples } from './timing.js';

describe('projectToRenderRequest', () => {
  it('maps AI project tracks and MIDI notes to flat i32 layout', () => {
    const project = createEmptyProject();
    const track = addTrack(project, {
      id: 't-main',
      name: 'AI Bass',
      color: '#111',
      muted: false,
      solo: false,
      volume: 0.5,
      ...defaultTrackFields('AI Bass', 'bass'),
    });
    addClip(project, {
      id: 'c1',
      name: 'Bass',
      kind: 'midi',
      trackId: track.id,
      startBeat: 4,
      lengthBeats: 4,
      notes: [
        {
          id: createId('note'),
          pitch: 40,
          startBeat: 0,
          durationBeats: 2,
          velocity: 90,
        },
      ],
    });
    const request = projectToRenderRequest(project);
    expect(request.sampleRate).toBe(DEFAULT_SAMPLE_RATE);
    expect(request.tracks).toHaveLength(1);
    expect(request.tracks[0]?.gainMilli).toBe(500);
    expect(request.tracks[0]?.notes[0]?.startSample).toBe(
      beatsToSamples(4, project.tempo, DEFAULT_SAMPLE_RATE),
    );
  });
});