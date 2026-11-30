import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function validateXmlAgainstXsd(xml: string, xsdPath: string): void {
  const dir = mkdtempSync(join(tmpdir(), 'dawproject-xsd-'));
  const xmlPath = join(dir, 'document.xml');
  writeFileSync(xmlPath, xml, 'utf8');
  execFileSync('xmllint', ['--noout', '--schema', xsdPath, xmlPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
}