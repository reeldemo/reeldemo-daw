import { strToU8, zipSync } from 'fflate';

export interface DawprojectZipEntry {
  /** Path inside the .dawproject archive */
  path: string;
  data: Uint8Array;
}

export function buildDawprojectZip(entries: DawprojectZipEntry[]): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  for (const entry of entries) {
    files[entry.path] = entry.data;
  }
  return zipSync(files);
}

export function textEntry(path: string, text: string): DawprojectZipEntry {
  return { path, data: strToU8(text) };
}