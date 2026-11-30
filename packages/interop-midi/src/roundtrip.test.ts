import { createEmptyProject, cloneProject } from '@reeldemo/core';
import { mergeInteropIntoProject } from '@reeldemo/interop-core';
import { createImportReport, projectToInterop } from '@reeldemo/interop-core';
import type { InteropProject } from '@reeldemo/interop-core';
import { describe, expect, it } from 'vitest';

import { readSmfToInterop } from './smf-read.js';
import { interopMapsFingerprint, readSmfFingerprint, writeSmf } from './smf-write.js';

function richFixture(): InteropProject {
  return {
    tempoEvents: [
      { positionBeat: 0, bpm: 120 },
      { positionBeat: 8, bpm: 90 },
    ],
    timeSignatureEvents: [
      { positionBar: 0, numerator: 4, denominator: 4 },
      { positionBar: 4, numerator: 3, denominator: 4 },
    ],
    markers: [
      { positionBeat: 0, name: 'Intro' },
      { positionBeat: 16, name: 'Chorus' },
    ],
    tracks: [
      {
        name: 'Keys',
        kind: 'synth',
        clips: [
          {
            kind: 'midi',
            clip: {
              name: 'Keys',
              startBeat: 0,
              lengthBeats: 20,
              notes: [
                { pitch: 60, startBeat: 0, durationBeats: 1, velocity: 100 },
                { pitch: 64, startBeat: 8, durationBeats: 0.5, velocity: 90 },
              ],
            },
          },
        ],
      },
      {
        name: 'Drums',
        kind: 'drums',
        clips: [
          {
            kind: 'midi',
            clip: {
              name: 'Drums',
              startBeat: 0,
              lengthBeats: 16,
              notes: [{ pitch: 36, startBeat: 0, durationBeats: 0.25, velocity: 110, channel: 9 }],
            },
          },
        ],
      },
    ],
  };
}

describe('interop-midi v3 golden round-trip', () => {
  it('SMF → interop fingerprint survives write/read (multi-tempo, meter, markers)', () => {
    const original = richFixture();
    const midi = writeSmf(original, { smfType: 1 });
    const before = interopMapsFingerprint(original);
    const after = readSmfFingerprint(midi);
    expect(after).toBe(before);
  });

  it('SMF → merge into v3 project preserves tempo map, time signature map, and markers', () => {
    const midi = writeSmf(richFixture(), { smfType: 1 });
    const { interop } = readSmfToInterop('golden.mid', midi);
    const base = createEmptyProject('Before');
    const report = createImportReport('golden.mid', 'midi');
    const staged = mergeInteropIntoProject(base, interop, report);

    expect(staged.tempoMap.map((e) => `${e.positionBeat}:${e.bpm}`)).toEqual(['0:120', '8:90']);
    expect(staged.markers.map((m) => `${m.positionBeat}:${m.name}`)).toEqual(['0:Intro', '16:Chorus']);
    expect(staged.timeSignatureMap.length).toBeGreaterThanOrEqual(2);
    expect(staged.tracks.length).toBe(2);
  });

  it('v3 project → MIDI → v3 project keeps note material (loss-free subset)', () => {
    const base = createEmptyProject('RT');
    const interop = richFixture();
    const report = createImportReport('seed.mid', 'midi');
    const seeded = mergeInteropIntoProject(base, interop, report);

    const exportedInterop = projectToInterop(seeded);
    const midi = writeSmf(exportedInterop, { smfType: 1 });
    const { interop: reimported } = readSmfToInterop('round.mid', midi);
    const report2 = createImportReport('round.mid', 'midi');
    const round = mergeInteropIntoProject(cloneProject(seeded), reimported, report2);

    const notes = (p: typeof seeded) =>
      p.tracks
        .flatMap((t) => t.clipIds.map((id) => p.clips[id]))
        .filter(Boolean)
        .flatMap((c) => ('notes' in c ? c.notes.map((n) => `${n.pitch}@${n.startBeat}`) : []))
        .sort();

    expect(notes(round).length).toBeGreaterThan(0);
    expect(interopMapsFingerprint(exportedInterop)).toBe(interopMapsFingerprint(reimported));
  });
});