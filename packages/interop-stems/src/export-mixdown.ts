import { encodeWav, type ProjectRenderEngine } from '@reeldemo/audio';
import type { Project } from '@reeldemo/core';

import { encodeFlac } from './encode-flac.js';
import { padRenderTail, tailSamplesFromSeconds } from './tail.js';
import type { MixdownExportOptions, MixdownExportResult } from './types.js';
import { sanitizeStemFileLabel } from './stem-plan.js';

export function mixdownFileName(projectName: string, format: 'wav' | 'flac', bitDepth?: 16 | 24): string {
  const label = sanitizeStemFileLabel(projectName);
  if (format === 'flac') return `${label} mix.flac`;
  if (bitDepth === 24) return `${label} mix-24bit.wav`;
  return `${label} mix.wav`;
}

export async function exportMixdown(
  engine: ProjectRenderEngine,
  project: Project,
  options: MixdownExportOptions = {},
): Promise<MixdownExportResult> {
  const format = options.format ?? 'wav';
  const bitDepth = options.bitDepth ?? 16;

  let render = await engine.renderProjectOffline(project, 'float32');
  const sampleRate = render.sampleRate;
  const tailFrames = tailSamplesFromSeconds(options.tailSeconds ?? 0, sampleRate);
  if (tailFrames > 0) {
    render = padRenderTail(render, tailFrames);
  }

  const frames =
    render.format === 'float32'
      ? (render.samples as Float32Array).length / render.channels
      : (render.samples as Int16Array).length / render.channels;

  const fileName = mixdownFileName(project.name, format, bitDepth);
  if (format === 'flac') {
    const flac = await encodeFlac(render, bitDepth);
    return {
      format: 'flac',
      fileName,
      mimeType: 'audio/flac',
      data: flac,
      byteLength: flac.byteLength,
      stub: engine.isStubRender(),
      sampleRate,
      bitDepth,
      frameLength: frames,
    };
  }

  const wav = encodeWav(render, bitDepth);
  return {
    format: 'wav',
    fileName,
    mimeType: 'audio/wav',
    data: wav,
    byteLength: wav.byteLength,
    stub: engine.isStubRender(),
    sampleRate,
    bitDepth,
    frameLength: frames,
  };
}