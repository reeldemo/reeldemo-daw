const pendingBySourcePath = new Map<string, Uint8Array>();

export function stagePendingAudioMedia(relativePath: string, bytes: Uint8Array): void {
  pendingBySourcePath.set(relativePath, bytes);
}

export function takePendingAudioMedia(relativePath: string): Uint8Array | undefined {
  const bytes = pendingBySourcePath.get(relativePath);
  if (bytes) pendingBySourcePath.delete(relativePath);
  return bytes;
}

export function peekPendingAudioMedia(relativePath: string): Uint8Array | undefined {
  return pendingBySourcePath.get(relativePath);
}