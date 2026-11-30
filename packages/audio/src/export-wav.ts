import type { ProjectRenderEngine } from './types.js';
import type { Project } from '@reeldemo/core';

import { encodeWav, type WavBitDepth } from './wav-encode.js';

export interface ExportWavOptions {
  bitDepth?: WavBitDepth;
}

export interface ExportWavOutput {
  wav: Uint8Array;
  stub: boolean;
  sampleRate: number;
  frameLength: number;
  channels: number;
  bitDepth: WavBitDepth;
}

export async function exportWav(
  engine: ProjectRenderEngine,
  project: Project,
  options: ExportWavOptions = {},
): Promise<ExportWavOutput> {
  const bitDepth = options.bitDepth ?? 16;
  const render = await engine.renderProjectOffline(project, 'float32');
  const wav = encodeWav(render, bitDepth);
  const frameLength =
    render.format === 'float32'
      ? (render.samples as Float32Array).length / render.channels
      : (render.samples as Int16Array).length / render.channels;
  return {
    wav,
    stub: engine.isStubRender(),
    sampleRate: render.sampleRate,
    frameLength,
    channels: render.channels,
    bitDepth,
  };
}