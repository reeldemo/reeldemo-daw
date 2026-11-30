#!/usr/bin/env node
/** Writes stereo s16le raw PCM (li --render-file wire format). */
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = args.indexOf('--render-file');
if (flag < 0 || args.length < flag + 3) process.exit(2);
const request = readFileSync(args[flag + 1]);
const outPath = args[flag + 2];
const lengthSamples = request.readInt32LE(16);
const frames = lengthSamples * 2;
const buf = Buffer.alloc(frames * 2);
for (let i = 0; i < frames; i++) {
  buf.writeInt16LE((i % 97) * 40, i * 2);
}
writeFileSync(outPath, buf);
process.exit(0);