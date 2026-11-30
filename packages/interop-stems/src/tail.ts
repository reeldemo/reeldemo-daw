import type { RenderResult } from '@reeldemo/audio';

export function clampTailSeconds(value: number | undefined): number {
  if (value === undefined || Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(10, value));
}

export function tailSamplesFromSeconds(seconds: number, sampleRate: number): number {
  return Math.round(clampTailSeconds(seconds) * sampleRate);
}

export function padRenderTail(render: RenderResult, extraFrames: number): RenderResult {
  if (extraFrames <= 0) return render;
  const { channels, sampleRate } = render;
  if (render.format === 'int16') {
    const src = render.samples as Int16Array;
    const frameCount = src.length / channels;
    const next = new Int16Array((frameCount + extraFrames) * channels);
    next.set(src);
    return { sampleRate, channels, format: 'int16', samples: next };
  }
  const src = render.samples as Float32Array;
  const frameCount = src.length / channels;
  const next = new Float32Array((frameCount + extraFrames) * channels);
  next.set(src);
  return { sampleRate, channels, format: 'float32', samples: next };
}