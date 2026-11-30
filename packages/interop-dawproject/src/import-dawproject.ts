import { unzipSync } from 'fflate';

import { createImportReport, type ImportReport } from '@reeldemo/interop-core';
import type { InteropProject } from '@reeldemo/interop-core';

import { readProjectXml } from './read-project-xml.js';

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function readMetadataTitle(metadataXml: string): string | undefined {
  const match = /<Title>([^<]*)<\/Title>/i.exec(metadataXml);
  return match?.[1]?.trim() || undefined;
}

export function importDawprojectBytes(
  data: Uint8Array,
  fileName = 'import.dawproject',
  report?: ImportReport,
): { project: InteropProject; report: ImportReport } {
  const importReport = report ?? createImportReport(fileName, 'dawproject');
  const files = unzipSync(data);
  const projectBytes = files['project.xml'];
  if (!projectBytes) {
    throw new Error('DAWproject ZIP missing project.xml');
  }
  const projectXml = decodeUtf8(projectBytes);
  let title: string | undefined;
  const metadataBytes = files['metadata.xml'];
  if (metadataBytes) {
    title = readMetadataTitle(decodeUtf8(metadataBytes));
  }
  const interop = readProjectXml(projectXml, importReport, title);
  return { project: interop, report: importReport };
}