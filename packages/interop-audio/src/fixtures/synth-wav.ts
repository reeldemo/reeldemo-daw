/** Generate a deterministic 16-bit PCM WAV fixture (tests; no external assets). */
export function synthPcm16Wav(options: {
  sampleRate?: number;
  frames?: number;
  frequencyHz?: number;
  amplitude?: number;
}): Uint8Array {
  const sampleRate = options.sampleRate ?? 44_100;
  const frames = options.frames ?? sampleRate;
  const freq = options.frequencyHz ?? 440;
  const amp = options.amplitude ?? 0.25;
  const channels = 1;
  const bits = 16;
  const blockAlign = (channels * bits) / 8;
  const dataSize = frames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bits, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    const s = Math.sin(2 * Math.PI * freq * t) * amp;
    const pcm = Math.max(-32768, Math.min(32767, Math.round(s * 32_767)));
    view.setInt16(o, pcm, true);
    o += 2;
  }
  return new Uint8Array(buffer);
}

export function synthFloat32Wav(sampleRate = 48_000, frames = 1024): Uint8Array {
  const freq = 220;
  const channels = 1;
  const bits = 32;
  const blockAlign = (channels * bits) / 8;
  const dataSize = frames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 3, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bits, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    view.setFloat32(o, Math.sin(2 * Math.PI * freq * t) * 0.5, true);
    o += 4;
  }
  return new Uint8Array(buffer);
}