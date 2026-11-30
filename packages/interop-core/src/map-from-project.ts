import type { Project } from '@reeldemo/core';
import { isAudioClip, isMidiClip } from '@reeldemo/core';

import { createImportReport, reportMapped } from './report.js';
import type { ImportReport } from './report.js';
import type {
  InteropClip,
  InteropProject,
  InteropTrack,
  InteropTrackKind,
} from './types.js';

function trackKindFromCore(type: Project['tracks'][number]['type']): InteropTrackKind {
  switch (type) {
    case 'audio':
      return 'audio';
    case 'drums':
      return 'drums';
    case 'bass':
      return 'bass';
    default:
      return 'synth';
  }
}

export function projectToInterop(project: Project, fileName = 'export'): InteropProject {
  const report = createImportReport(fileName, 'reeldemo-core-v3');

  const tracks: InteropTrack[] = project.tracks.map((track) => {
    const clips: InteropClip[] = [];
    for (const clipId of track.clipIds) {
      const clip = project.clips[clipId];
      if (!clip) continue;
      if (isMidiClip(clip)) {
        clips.push({
          kind: 'midi',
          clip: {
            name: clip.name,
            startBeat: clip.startBeat,
            lengthBeats: clip.lengthBeats,
            notes: clip.notes.map((n) => ({
              pitch: n.pitch,
              startBeat: n.startBeat,
              durationBeats: n.durationBeats,
              velocity: n.velocity,
            })),
          },
        });
      } else if (isAudioClip(clip)) {
        clips.push({
          kind: 'audio',
          clip: {
            name: clip.name,
            startBeat: clip.startBeat,
            lengthBeats: clip.lengthBeats,
            sourcePath: clip.sourcePath,
            offsetSamples: clip.offsetSamples,
            lengthSamples: clip.lengthSamples,
            gain: clip.gain,
          },
        });
      }
    }
    return {
      name: track.name,
      kind: trackKindFromCore(track.type),
      color: track.color,
      volume: track.volume,
      pan: track.pan,
      muted: track.muted,
      clips,
    };
  });

  reportMapped(report, `${project.tempoMap.length} tempo event(s)`);
  reportMapped(report, `${project.timeSignatureMap.length} time signature event(s)`);
  reportMapped(report, `${project.markers.length} marker(s)`);

  return {
    name: project.name,
    tempoEvents: project.tempoMap.map((e) => ({
      positionBeat: e.positionBeat,
      bpm: e.bpm,
    })),
    timeSignatureEvents: project.timeSignatureMap.map((e) => ({
      positionBar: e.positionBar,
      numerator: e.numerator,
      denominator: e.denominator,
    })),
    markers: project.markers.map((m) => ({
      positionBeat: m.positionBeat,
      name: m.name,
      color: m.color,
    })),
    tracks,
  };
}

export function exportReportFromProject(fileName: string): ImportReport {
  return createImportReport(fileName, 'reeldemo-core-v3');
}