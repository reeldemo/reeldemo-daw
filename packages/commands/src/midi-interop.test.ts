import { DawSession } from '@reeldemo/commands';
import { createEmptyProject } from '@reeldemo/core';
import { writeSmf } from '@reeldemo/interop-midi';
import type { InteropProject } from '@reeldemo/interop-core';
import { describe, expect, it } from 'vitest';

const ACTOR = { kind: 'user' as const, id: 'user', displayName: 'You' };

function miniMidi(): Uint8Array {
  const interop: InteropProject = {
    tempoEvents: [{ positionBeat: 0, bpm: 96 }],
    timeSignatureEvents: [{ positionBar: 0, numerator: 4, denominator: 4 }],
    markers: [],
    tracks: [
      {
        name: 'Lead',
        kind: 'synth',
        clips: [
          {
            kind: 'midi',
            clip: {
              name: 'Lead',
              startBeat: 0,
              lengthBeats: 2,
              notes: [{ pitch: 72, startBeat: 0, durationBeats: 1, velocity: 80 }],
            },
          },
        ],
      },
    ],
  };
  return writeSmf(interop, { smfType: 0 });
}

describe('MIDI import via interop registry', () => {
  it('stages AI Diff preview without mutating project until accept', () => {
    const session = new DawSession(createEmptyProject('Before'));
    const beforeTracks = session.getProject().tracks.length;

    const result = session.importMidiPreview(miniMidi(), ACTOR, 'mini.mid');
    expect(session.getProject().tracks.length).toBe(beforeTracks);
    expect(result.pendingAiDiff).not.toBeNull();
    expect(result.report.sourceFormat).toBe('midi');

    session.acceptAiDiff();
    expect(session.getProject().tracks.length).toBeGreaterThan(beforeTracks);
    expect(session.getProject().tempo).toBeCloseTo(96, 2);
  });
});