import { DEFAULT_SAMPLE_RATE } from '@reeldemo/core';
import { readWavDataByteLength, readWavSampleRate, wavIsRiff } from '@reeldemo/audio';
import decodeWav from '@audio/decode-wav';
import { describe, expect, it } from 'vitest';

import { processAudioImport } from './import-audio.js';
import { synthFloat32Wav, synthPcm16Wav } from './fixtures/synth-wav.js';

describe('processAudioImport', () => {
  it('round-trips PCM16 WAV through PCM24 normalize', async () => {
    const src = synthPcm16Wav({ sampleRate: 44_100, frames: 2048, frequencyHz: 523.25 });
    const result = await processAudioImport('lead.wav', src, 120);
    expect(wavIsRiff(result.pcm24Wav)).toBe(true);
    expect(readWavSampleRate(result.pcm24Wav)).toBe(DEFAULT_SAMPLE_RATE);
    expect(readWavDataByteLength(result.pcm24Wav)).toBe(result.lengthSamples * 3);
    expect(result.waveformPeaks.length).toBeGreaterThan(0);
    expect(result.report.warnings.length).toBe(0);
  });

  it('resamples float32 WAV to project rate', async () => {
    const src = synthFloat32Wav(48_000, 4096);
    const result = await processAudioImport('pad.wav', src, 90);
    expect(readWavSampleRate(result.pcm24Wav)).toBe(DEFAULT_SAMPLE_RATE);
    expect(result.report.mapped.some((m) => /Resampled/.test(m))).toBe(true);
    const roundTrip = decodeWav(result.pcm24Wav);
    expect(roundTrip.sampleRate).toBe(DEFAULT_SAMPLE_RATE);
    expect(roundTrip.channelData[0]!.length).toBe(result.lengthSamples);
  });

  it('golden decode→encode→decode is sample-aligned for 16-bit fixture', async () => {
    const src = synthPcm16Wav({ sampleRate: DEFAULT_SAMPLE_RATE, frames: 1024 });
    const first = decodeWav(src);
    const result = await processAudioImport('golden.wav', src, 120);
    const second = decodeWav(result.pcm24Wav);
    expect(second.sampleRate).toBe(first.sampleRate);
    expect(second.channelData[0]!.length).toBe(first.channelData[0]!.length);
    const a = first.channelData[0]!;
    const b = second.channelData[0]!;
    let err = 0;
    for (let i = 0; i < a.length; i++) {
      err = Math.max(err, Math.abs(a[i]! - b[i]!));
    }
    expect(err).toBeLessThan(0.002);
  });
});