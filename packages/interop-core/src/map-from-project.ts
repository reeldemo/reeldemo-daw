import type { Project } from '@reeldemo/core';
import { isAudioClip, isMidiClip } from '@reeldemo/core';

import { createImportReport, reportWarning } from './report.js';
import type { ImportReport } from './report.js';
import type {
  InteropClip,
  InteropProject,
  InteropTrack,
  InteropTrackKind,
} from './types.js';

function trackKindFromCore(type: Project['tracks'][number]['type']): InteropTrackKind {
  switch (type) {
    case 'drums':
      return 'drums';
    case 'bass':
      return 'bass';
    default:
      return 'synth';
  }
}

export function projectToInterop(project: Project, fileName = 'export'): InteropProject {
  const report = createImportReport(fileName, 'reeldemo-core-v2');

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

  reportWarning(
    report,
    'tempoMap',
    'Single project tempo exported as one tempo event at beat 0 (schema v3 will export full map).',
  );
  reportWarning(
    report,
    'markers',
    'Markers are not in core schema v2 yet — none exported.',
  );

  return {
    name: project.name,
    tempoEvents: [{ beat: 0, bpm: project.tempo }],
    timeSignatureEvents: [
      {
        beat: 0,
        numerator: project.timeSignature.numerator,
        denominator: project.timeSignature.denominator,
      },
    ],
    markers: [],
    tracks,
  };
}

export function exportReportFromProject(fileName: string): ImportReport {
  return createImportReport(fileName, 'reeldemo-core-v2');
}