import { beatsToSamplesWithTempoMap, type Project } from '@reeldemo/core';
import { projectLengthBeats } from '@reeldemo/engine-protocol';

import { tailSamplesFromSeconds } from './tail.js';

/** Sample length of project content (tempo-map aware) plus optional wall-clock tail silence. */
export function projectRenderLengthSamples(
  project: Project,
  sampleRate: number,
  tailSeconds?: number,
): number {
  const contentSamples = beatsToSamplesWithTempoMap(
    projectLengthBeats(project),
    project.tempoMap,
    sampleRate,
  );
  return contentSamples + tailSamplesFromSeconds(tailSeconds ?? 0, sampleRate);
}