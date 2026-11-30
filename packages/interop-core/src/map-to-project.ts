import {
  addClip,
  addMarker,
  addTrack,
  cloneProject,
  createId,
  defaultTrackFields,
  sortTempoEvents,
  syncTempoFromMap,
  syncTimeSignatureFromMap,
  type AudioClip,
  type MidiClip,
  type Project,
  type TrackType,
} from '@reeldemo/core';

import {
  createImportReport,
  mergeImportReports,
  reportMapped,
} from './report.js';
import type { ImportReport } from './report.js';
import type { InteropProject, InteropTrack, InteropTrackKind } from './types.js';

function resolveTrackType(kind: InteropTrackKind): TrackType {
  if (kind === 'audio') return 'audio';
  if (kind === 'drums') return 'drums';
  if (kind === 'bass') return 'bass';
  if (kind === 'synth' || kind === 'midi') return 'synth';
  return 'synth';
}

function applyInteropMaps(project: Project, interop: InteropProject, report: ImportReport): void {
  if (interop.tempoEvents.length > 0) {
    project.tempoMap = interop.tempoEvents.map((e) => ({
      id: createId('tmap'),
      positionBeat: e.positionBeat,
      bpm: e.bpm,
    }));
    project.tempoMap = sortTempoEvents(project.tempoMap);
    syncTempoFromMap(project);
    reportMapped(report, `tempo map (${interop.tempoEvents.length} event(s))`);
  }

  if (interop.timeSignatureEvents.length > 0) {
    project.timeSignatureMap = interop.timeSignatureEvents.map((e) => ({
      id: createId('tsig'),
      positionBar: e.positionBar,
      numerator: e.numerator,
      denominator: e.denominator,
    }));
    project.timeSignatureMap.sort((a, b) => a.positionBar - b.positionBar);
    syncTimeSignatureFromMap(project);
    reportMapped(report, `time signature map (${interop.timeSignatureEvents.length} event(s))`);
  }

  for (const marker of interop.markers) {
    addMarker(project, {
      name: marker.name,
      positionBeat: marker.positionBeat,
      color: marker.color,
    });
    reportMapped(report, `marker "${marker.name}" @ beat ${marker.positionBeat}`);
  }
}

function addInteropTrack(project: Project, track: InteropTrack, report: ImportReport): void {
  const trackId = createId('trk');
  const trackType = resolveTrackType(track.kind);

  const coreTrack = {
    id: trackId,
    name: track.name,
    color: track.color ?? '#3f595b',
    muted: track.muted ?? false,
    solo: false,
    volume: track.volume ?? 0.8,
    clipIds: [] as string[],
    ...defaultTrackFields(track.name, trackType),
  };
  if (track.pan !== undefined) coreTrack.pan = track.pan;
  addTrack(project, coreTrack);
  reportMapped(report, `track "${track.name}" (${trackType})`);

  for (const entry of track.clips) {
    const clipId = createId('clp');
    if (entry.kind === 'midi') {
      const c = entry.clip;
      const midi: MidiClip = {
        id: clipId,
        name: c.name,
        kind: 'midi',
        trackId,
        startBeat: c.startBeat,
        lengthBeats: c.lengthBeats,
        notes: c.notes.map((n) => ({
          id: createId('note'),
          pitch: n.pitch,
          startBeat: n.startBeat,
          durationBeats: n.durationBeats,
          velocity: n.velocity,
        })),
      };
      addClip(project, midi);
      reportMapped(report, `MIDI clip "${c.name}" (${c.notes.length} notes)`);
    } else {
      const c = entry.clip;
      const audio: AudioClip = {
        id: clipId,
        name: c.name,
        kind: 'audio',
        trackId,
        startBeat: c.startBeat,
        lengthBeats: c.lengthBeats,
        sourcePath: c.sourcePath,
        offsetSamples: c.offsetSamples,
        lengthSamples: c.lengthSamples,
        gain: c.gain,
      };
      addClip(project, audio);
      reportMapped(report, `audio clip "${c.name}"`);
    }
  }
}

/** Merge imported interop content into a copy of `base` (arrangement additive import). */
export function mergeInteropIntoProject(
  base: Project,
  interop: InteropProject,
  importReport: ImportReport,
): Project {
  const project = cloneProject(base);
  const report = createImportReport(importReport.fileName, importReport.sourceFormat);
  mergeImportReports(report, importReport);

  applyInteropMaps(project, interop, report);
  if (interop.name && interop.name !== project.name) {
    project.name = interop.name;
    reportMapped(report, `project name → ${interop.name}`);
  }

  for (const track of interop.tracks) {
    addInteropTrack(project, track, report);
  }

  Object.assign(importReport, {
    mapped: report.mapped,
    dropped: report.dropped,
    warnings: report.warnings,
  });

  return project;
}