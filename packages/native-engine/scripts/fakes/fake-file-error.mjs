#!/usr/bin/env node
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = args.indexOf('--render-file');
if (flag < 0) process.exit(9);
const outPath = args[flag + 2];
const message = 'synthetic render failure';
const chars = [...message].map((c) => c.charCodeAt(0));
const bodyInts = [42, chars.length, ...chars];
const bodyLength = 8 + bodyInts.length * 4;
const frame = Buffer.alloc(4 + bodyLength);
frame.writeInt32LE(bodyLength, 0);
frame.writeInt32LE(1, 4);
frame.writeInt32LE(6, 8);
let o = 12;
for (const v of bodyInts) {
  frame.writeInt32LE(v, o);
  o += 4;
}
writeFileSync(outPath, frame);
process.exit(4);