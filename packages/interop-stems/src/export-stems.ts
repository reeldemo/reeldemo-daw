import { encodeWav, type ProjectRenderEngine } from '@reeldemo/audio';
import type { Project } from '@reeldemo/core';
import { projectToInterop } from '@reeldemo/interop-core';
import { writeSmf } from '@reeldemo/interop-midi';

import { encodeFlac } from './encode-flac.js';
import { planStems, stemFlacFileName, stemMidFileName, stemWavFileName } from './stem-plan.js';
import { projectWithSingleTrack } from './project-for-track.js';
import { projectWithSoloTrack } from './solo-project.js';
import { padRenderTail, tailSamplesFromSeconds } from './tail.js';
import type { StemExportOptions, StemExportResult } from './types.js';

export async function exportStems(
  engine: ProjectRenderEngine,
  project: Project,
  options: StemExportOptions = {},
): Promise<StemExportResult> {
  const format = options.format ?? 'wav';
  const bitDepth = options.bitDepth ?? 16;

  const { stems, skippedMutedTrackIds, skippedAudioTrackIds, skippedAudioTracks } =
    planStems(project);
  const files: StemExportResult['files'] = [];

  let sampleRate = 44_100;
  let frameLength = 0;
  let stub = engine.isStubRender();

  for (const stem of stems) {
    const solo = projectWithSoloTrack(project, stem.track.id);
    let renderForEncode = await engine.renderProjectOffline(solo, 'float32');
    stub = engine.isStubRender();
    sampleRate = renderForEncode.sampleRate;

    const tailFrames = tailSamplesFromSeconds(options.tailSeconds ?? 0, sampleRate);
    if (tailFrames > 0) {
      renderForEncode = padRenderTail(renderForEncode, tailFrames);
    }

    const frames =
      renderForEncode.format === 'float32'
        ? (renderForEncode.samples as Float32Array).length / renderForEncode.channels
        : (renderForEncode.samples as Int16Array).length / renderForEncode.channels;
    frameLength = Math.max(frameLength, frames);

    if (format === 'flac') {
      const flac = await encodeFlac(renderForEncode, bitDepth);
      files.push({
        fileName: stemFlacFileName(stem.index, stem.track.name),
        mimeType: 'audio/flac',
        data: flac,
        byteLength: flac.byteLength,
        trackId: stem.track.id,
        trackName: stem.track.name,
      });
    } else {
      const wav = encodeWav(renderForEncode, bitDepth);
      files.push({
        fileName: stemWavFileName(stem.index, stem.track.name, bitDepth),
        mimeType: 'audio/wav',
        data: wav,
        byteLength: wav.byteLength,
        trackId: stem.track.id,
        trackName: stem.track.name,
      });
    }

    if (options.includeMidi) {
      const trackProject = projectWithSingleTrack(project, stem.track.id);
      const interop = projectToInterop(trackProject, stem.fileBaseName);
      const midi = writeSmf(interop, { smfType: 0 });
      files.push({
        fileName: stemMidFileName(stem.index, stem.track.name),
        mimeType: 'audio/midi',
        data: midi,
        byteLength: midi.byteLength,
        trackId: stem.track.id,
        trackName: stem.track.name,
      });
    }
  }

  return {
    files,
    stub,
    sampleRate,
    frameLength,
    skippedMutedTrackIds,
    skippedAudioTrackIds,
    skippedAudioTracks,
  };
}