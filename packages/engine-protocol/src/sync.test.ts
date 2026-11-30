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
import { beatsToSamplesWithTempoMap } from './timing.js';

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
      beatsToSamplesWithTempoMap(4, project.tempoMap, DEFAULT_SAMPLE_RATE),
    );
  });

  it('skips audio tracks and audio clips without failing', () => {
    const project = createEmptyProject();
    const audioTrack = addTrack(project, {
      id: 't-audio',
      name: 'Samples',
      color: '#333',
      muted: false,
      solo: false,
      volume: 1,
      type: 'audio',
      pan: 0,
      instrument: defaultTrackFields('Samples', 'audio').instrument,
      clipIds: [],
    });
    addClip(project, {
      id: 'c-audio',
      name: 'Loop',
      kind: 'audio',
      trackId: audioTrack.id,
      startBeat: 0,
      lengthBeats: 4,
      sourcePath: '/tmp/loop.wav',
      offsetSamples: 0,
      lengthSamples: 88_200,
      gain: 1,
    });
    const request = projectToRenderRequest(project);
    expect(request.tracks).toHaveLength(0);
  });

  it('maps note start samples across a tempo change at beat 4', () => {
    const project = createEmptyProject();
    project.tempoMap.push({ id: 'chg', positionBeat: 4, bpm: 60 });
    const track = addTrack(project, {
      id: 't1',
      name: 'Lead',
      color: '#111',
      muted: false,
      solo: false,
      volume: 1,
      ...defaultTrackFields('Lead', 'synth'),
    });
    addClip(project, {
      id: 'c1',
      name: 'Late',
      kind: 'midi',
      trackId: track.id,
      startBeat: 6,
      lengthBeats: 2,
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
    const request = projectToRenderRequest(project);
    const note = request.tracks[0]?.notes[0];
    expect(note?.startSample).toBe(
      beatsToSamplesWithTempoMap(6, project.tempoMap, DEFAULT_SAMPLE_RATE),
    );
  });
});