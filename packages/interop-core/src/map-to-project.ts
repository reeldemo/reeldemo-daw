import {
  addClip,
  addTrack,
  cloneProject,
  createId,
  defaultTrackFields,
  inferTrackTypeFromName,
  setTempo,
  type AudioClip,
  type MidiClip,
  type Project,
  type TrackType,
} from '@reeldemo/core';

import {
  createImportReport,
  mergeImportReports,
  reportDropped,
  reportMapped,
  reportWarning,
} from './report.js';
import type { ImportReport } from './report.js';
import type { InteropProject, InteropTrack, InteropTrackKind } from './types.js';

function resolveTrackType(kind: InteropTrackKind, name: string): TrackType {
  if (kind === 'drums') return 'drums';
  if (kind === 'bass') return 'bass';
  if (kind === 'audio') return inferTrackTypeFromName(name);
  if (kind === 'midi') return inferTrackTypeFromName(name);
  return inferTrackTypeFromName(name);
}

function applyTempoAndTimeSignature(
  project: Project,
  interop: InteropProject,
  report: ImportReport,
): void {
  const tempo = interop.tempoEvents[0];
  if (tempo) {
    setTempo(project, tempo.bpm);
    reportMapped(report, `tempo=${tempo.bpm} BPM (first tempo event)`);
  }
  if (interop.tempoEvents.length > 1) {
    reportDropped(
      report,
      'tempoMap',
      `${interop.tempoEvents.length - 1} additional tempo event(s) until schema v3 lands`,
    );
  }

  const ts = interop.timeSignatureEvents[0];
  if (ts) {
    project.timeSignature = { numerator: ts.numerator, denominator: ts.denominator };
    reportMapped(report, `time signature ${ts.numerator}/${ts.denominator}`);
  }
  if (interop.timeSignatureEvents.length > 1) {
    reportDropped(
      report,
      'timeSignatureMap',
      `${interop.timeSignatureEvents.length - 1} additional time-signature change(s) until schema v3`,
    );
  }

  if (interop.markers.length > 0) {
    reportDropped(
      report,
      'markers',
      `${interop.markers.length} marker(s) — core schema v2 has no marker storage yet (I0)`,
    );
  }
}

function addInteropTrack(project: Project, track: InteropTrack, report: ImportReport): string {
  const trackId = createId('trk');
  const trackType = resolveTrackType(track.kind, track.name);

  if (track.kind === 'audio') {
    reportWarning(
      report,
      'audioTrack',
      `Track "${track.name}" is audio-native; placed as ${trackType} until schema v3 audio tracks`,
    );
  }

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
  reportMapped(report, `track "${track.name}"`);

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

  return trackId;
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

  applyTempoAndTimeSignature(project, interop, report);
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