export function mediaFileNameFromImport(originalFileName: string, clipId?: string): string {
  const base = originalFileName.replace(/\.[^.]+$/, '');
  const safe = base
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 64);
  const suffix = clipId ? `_${clipId.slice(-8)}` : `_${Date.now()}`;
  return `${safe || 'import'}${suffix}.wav`;
}

export function mediaRelativePath(fileName: string): string {
  return `media/${fileName}`;
}