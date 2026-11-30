import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** True when `libxml2` xmllint is on PATH (needed for XSD golden tests). */
export function isXmllintAvailable(): boolean {
  const r = spawnSync('xmllint', ['--version'], { stdio: 'ignore' });
  return r.status === 0 && !r.error;
}

export function validateXmlAgainstXsd(xml: string, xsdPath: string): void {
  if (!isXmllintAvailable()) {
    throw new Error('xmllint not found — install libxml2-utils for XSD validation');
  }
  const dir = mkdtempSync(join(tmpdir(), 'dawproject-xsd-'));
  const xmlPath = join(dir, 'document.xml');
  writeFileSync(xmlPath, xml, 'utf8');
  execFileSync('xmllint', ['--noout', '--schema', xsdPath, xmlPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
}

/** Run XSD validation when xmllint is installed; no-op otherwise (local dev without libxml2). */
export function validateXmlAgainstXsdIfAvailable(xml: string, xsdPath: string): void {
  if (isXmllintAvailable()) {
    validateXmlAgainstXsd(xml, xsdPath);
  }
}