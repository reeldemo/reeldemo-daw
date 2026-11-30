import type { RenderResult } from './types.js';

export type WavBitDepth = 16 | 24;

export function encodeWav(
  render: RenderResult,
  bitDepth: WavBitDepth = 16,
): Uint8Array {
  const { sampleRate, channels } = render;
  const frameCount =
    render.format === 'int16'
      ? (render.samples as Int16Array).length / channels
      : (render.samples as Float32Array).length / channels;

  const bytesPerSample = bitDepth === 16 ? 2 : 3;
  const blockAlign = channels * bytesPerSample;
  const dataLength = frameCount * blockAlign;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);

  const pcm = new Uint8Array(dataLength);
  let o = 0;
  for (let f = 0; f < frameCount; f++) {
    for (let c = 0; c < channels; c++) {
      const idx = f * channels + c;
      let normalized: number;
      if (render.format === 'int16') {
        normalized = (render.samples as Int16Array)[idx]! / 32_767;
      } else {
        normalized = (render.samples as Float32Array)[idx]!;
      }
      normalized = Math.max(-1, Math.min(1, normalized));
      if (bitDepth === 16) {
        const s = Math.round(normalized * 32_767);
        pcm[o++] = s & 0xff;
        pcm[o++] = (s >> 8) & 0xff;
      } else {
        const s = Math.round(normalized * 8_388_607);
        pcm[o++] = s & 0xff;
        pcm[o++] = (s >> 8) & 0xff;
        pcm[o++] = (s >> 16) & 0xff;
      }
    }
  }

  const out = new Uint8Array(44 + dataLength);
  out.set(new Uint8Array(header), 0);
  out.set(pcm, 44);
  return out;
}

export function readWavSampleRate(wav: Uint8Array): number {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  return view.getUint32(24, true);
}

export function readWavDataByteLength(wav: Uint8Array): number {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  return view.getUint32(40, true);
}

export function wavIsRiff(wav: Uint8Array): boolean {
  if (wav.byteLength < 44) return false;
  return (
    wav[0] === 0x52 &&
    wav[1] === 0x49 &&
    wav[2] === 0x46 &&
    wav[3] === 0x46 &&
    wav[8] === 0x57 &&
    wav[9] === 0x41 &&
    wav[10] === 0x56 &&
    wav[11] === 0x45
  );
}