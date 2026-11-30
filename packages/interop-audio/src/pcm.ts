export interface PlanarPcm {
  channelData: Float32Array[];
  sampleRate: number;
}

export function interleavePlanar(channelData: Float32Array[]): Float32Array {
  const channels = channelData.length;
  if (channels === 0) return new Float32Array(0);
  const frameCount = channelData[0]!.length;
  if (channels === 1) return channelData[0]!;
  const out = new Float32Array(frameCount * channels);
  for (let f = 0; f < frameCount; f++) {
    for (let c = 0; c < channels; c++) {
      out[f * channels + c] = channelData[c]![f] ?? 0;
    }
  }
  return out;
}

export function deinterleave(interleaved: Float32Array, channels: number): Float32Array[] {
  const frameCount = Math.floor(interleaved.length / channels);
  const outs: Float32Array[] = [];
  for (let c = 0; c < channels; c++) {
    outs.push(new Float32Array(frameCount));
  }
  for (let f = 0; f < frameCount; f++) {
    for (let c = 0; c < channels; c++) {
      outs[c]![f] = interleaved[f * channels + c] ?? 0;
    }
  }
  return outs;
}

export function mixDownToMono(channelData: Float32Array[]): Float32Array {
  if (channelData.length === 0) return new Float32Array(0);
  if (channelData.length === 1) return channelData[0]!;
  const frameCount = channelData[0]!.length;
  const mono = new Float32Array(frameCount);
  for (let c = 0; c < channelData.length; c++) {
    const ch = channelData[c]!;
    for (let f = 0; f < frameCount; f++) {
      mono[f] += ch[f]! / channelData.length;
    }
  }
  return mono;
}

export function peakAbs(samples: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]!);
    if (a > peak) peak = a;
  }
  return peak;
}