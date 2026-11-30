import { createEmptyProject, addTrack, defaultTrackFields, addClip, writeNotes } from '@reeldemo/core';
import { mergeInteropIntoProject, createImportReport } from '@reeldemo/interop-core';
import { describe, expect, it } from 'vitest';

import { exportDawproject } from './export-dawproject.js';
import { importDawprojectBytes } from './import-dawproject.js';

function miniProject() {
  const project = createEmptyProject('Round Trip');
  const drums = addTrack(project, {
    id: 'trk-d',
    name: 'Drums',
    color: '#4488aa',
    muted: false,
    solo: false,
    volume: 0.85,
    ...defaultTrackFields('Drums', 'drums'),
  });
  addClip(project, {
    id: 'clp-d',
    name: 'Beat',
    kind: 'midi',
    trackId: drums.id,
    startBeat: 0,
    lengthBeats: 4,
    notes: [],
  });
  writeNotes(project, 'clp-d', [
    { id: 'n1', pitch: 36, startBeat: 0, durationBeats: 0.5, velocity: 110 },
  ]);
  return project;
}

describe('importDawprojectBytes', () => {
  it('round-trips our export into interop and core merge', async () => {
    const source = miniProject();
    const exported = await exportDawproject({ project: source });
    const { project: interop } = importDawprojectBytes(exported.bytes, 'rt.dawproject');

    expect(interop.tracks).toHaveLength(1);
    expect(interop.tracks[0].name).toBe('Drums');
    expect(interop.tracks[0].clips).toHaveLength(1);
    expect(interop.tracks[0].clips[0].kind).toBe('midi');

    const report = createImportReport('rt.dawproject', 'dawproject');
    const merged = mergeInteropIntoProject(createEmptyProject('Base'), interop, report);
    expect(merged.tracks).toHaveLength(1);
    expect(merged.tracks[0].type).toBe('drums');
    const clipId = merged.tracks[0].clipIds[0];
    const clip = merged.clips[clipId];
    expect(clip?.kind).toBe('midi');
    if (clip?.kind === 'midi') {
      expect(clip.notes).toHaveLength(1);
      expect(clip.notes[0].pitch).toBe(36);
    }
  });
});