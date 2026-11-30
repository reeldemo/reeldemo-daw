import { base64ToUint8Array } from '@reeldemo/core';

export async function readFileAsBase64(file: File): Promise<{ dataBase64: string; fileName: string }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return { dataBase64: btoa(binary), fileName: file.name };
}

export function downloadMidiBlob(dataBase64: string, fileName: string): void {
  const bytes = base64ToUint8Array(dataBase64);
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], { type: 'audio/midi' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.mid') ? fileName : `${fileName}.mid`;
  link.click();
  URL.revokeObjectURL(url);
}