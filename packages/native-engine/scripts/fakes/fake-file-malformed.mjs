#!/usr/bin/env node
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = args.indexOf('--render-file');
if (flag < 0) process.exit(9);
const outPath = args[flag + 2];
writeFileSync(outPath, 'not-a-wav');
process.exit(0);