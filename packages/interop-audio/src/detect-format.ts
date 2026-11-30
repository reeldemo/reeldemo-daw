export type AudioFileFormat = 'wav' | 'aiff' | 'aifc' | 'flac' | 'unknown';

export function detectAudioFormat(fileName: string, bytes: Uint8Array): AudioFileFormat {
  const ext = fileName.replace(/^.*\./, '').toLowerCase();
  if (ext === 'wav' || ext === 'wave') return 'wav';
  if (ext === 'aiff' || ext === 'aif') return 'aiff';
  if (ext === 'aifc') return 'aifc';
  if (ext === 'flac') return 'flac';
  if (bytes.byteLength >= 4) {
    const h0 = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
    if (h0 === 'RIFF') return 'wav';
    if (h0 === 'FORM') return 'aiff';
    if (h0 === 'fLaC') return 'flac';
  }
  return 'unknown';
}