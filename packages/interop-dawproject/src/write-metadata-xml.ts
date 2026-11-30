import { escapeXml } from './xml-escape.js';

export function writeMetadataXml(title: string): string {
  const safeTitle = escapeXml(title);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<MetaData>\n  <Title>${safeTitle}</Title>\n</MetaData>\n`;
}