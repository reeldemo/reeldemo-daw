import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { app } from 'electron';

export function projectMediaRoot(): string {
  return path.join(app.getPath('userData'), 'media');
}

export async function writeProjectMediaFile(relativePath: string, bytes: Uint8Array): Promise<string> {
  const root = projectMediaRoot();
  const full = path.join(root, ...relativePath.replace(/^media\//, '').split('/'));
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, Buffer.from(bytes));
  return full;
}