export interface PendingAudioUiMeta {
  waveformPeaks?: number[];
  originalFileName?: string;
}

const metaBySourcePath = new Map<string, PendingAudioUiMeta>();

export function stagePendingAudioUiMeta(relativePath: string, meta: PendingAudioUiMeta): void {
  metaBySourcePath.set(relativePath, meta);
}

export function takePendingAudioUiMeta(relativePath: string): PendingAudioUiMeta | undefined {
  const meta = metaBySourcePath.get(relativePath);
  if (meta) metaBySourcePath.delete(relativePath);
  return meta;
}