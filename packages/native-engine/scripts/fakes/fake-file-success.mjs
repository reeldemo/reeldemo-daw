#!/usr/bin/env node
/** Minimal --render-file fake: emits a canonical 44-byte-header stereo s16le WAV. */
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = args.indexOf('--render-file');
if (flag < 0) process.exit(9);
const reqPath = args[flag + 1];
const outPath = args[flag + 2];
const req = readFileSync(reqPath);
const sampleRate = req.readInt32LE(12);
const lengthSamples = req.readInt32LE(16);
const channels = 2;
const frameBytes = 44 + lengthSamples * channels * 2;
const out = Buffer.alloc(frameBytes);
out.write('RIFF', 0);
out.writeUInt32LE(frameBytes - 8, 4);
out.write('WAVEfmt ', 8);
out.writeUInt32LE(16, 16);
out.writeUInt16LE(1, 20);
out.writeUInt16LE(channels, 22);
out.writeUInt32LE(sampleRate, 24);
out.writeUInt32LE(sampleRate * channels * 2, 28);
out.writeUInt16LE(channels * 2, 32);
out.writeUInt16LE(16, 34);
out.write('data', 36);
out.writeUInt32LE(lengthSamples * channels * 2, 40);
for (let i = 0; i < lengthSamples; i++) {
  const sample = Math.round(Math.sin((i / sampleRate) * 440 * Math.PI * 2) * 12_000);
  out.writeInt16LE(sample, 44 + i * 4);
  out.writeInt16LE(sample, 44 + i * 4 + 2);
}
writeFileSync(outPath, out);
process.exit(0);