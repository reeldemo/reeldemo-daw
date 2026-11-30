import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { XMLValidationError } from 'xmllint-wasm';

/** True when native `libxml2` xmllint is on PATH. */
export function isNativeXmllintAvailable(): boolean {
  const r = spawnSync('xmllint', ['--version'], { stdio: 'ignore' });
  return r.status === 0 && !r.error;
}

/** @deprecated use isNativeXmllintAvailable */
export function isXmllintAvailable(): boolean {
  return isNativeXmllintAvailable();
}

function validateWithNativeXmllint(xml: string, xsdPath: string): void {
  const dir = mkdtempSync(join(tmpdir(), 'dawproject-xsd-'));
  const xmlPath = join(dir, 'document.xml');
  writeFileSync(xmlPath, xml, 'utf8');
  execFileSync('xmllint', ['--noout', '--schema', xsdPath, xmlPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
}

async function validateWithWasmXmllint(xml: string, xsdPath: string): Promise<void> {
  const { validateXML } = await import('xmllint-wasm');
  const schemaContents = readFileSync(xsdPath, 'utf8');
  const schemaName = basename(xsdPath);
  const result = await validateXML({
    xml: { fileName: 'document.xml', contents: xml },
    schema: [{ fileName: schemaName, contents: schemaContents }],
  });
  if (!result.valid) {
    const detail = result.errors.map((e: XMLValidationError) => e.rawMessage ?? e.message).join('\n');
    throw new Error(`XSD validation failed (${schemaName}): ${detail || result.rawOutput}`);
  }
}

function isWasmModuleMissing(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as NodeJS.ErrnoException).code;
  return code === 'ERR_MODULE_NOT_FOUND' || code === 'MODULE_NOT_FOUND';
}

/** Validate XML against an XSD (native xmllint when available, otherwise xmllint-wasm). */
export async function validateXmlAgainstXsd(xml: string, xsdPath: string): Promise<void> {
  if (isNativeXmllintAvailable()) {
    validateWithNativeXmllint(xml, xsdPath);
    return;
  }
  try {
    await validateWithWasmXmllint(xml, xsdPath);
  } catch (err) {
    if (isWasmModuleMissing(err)) {
      throw new Error(
        'No XSD validator available: install libxml2-utils (xmllint) or add devDependency xmllint-wasm',
        { cause: err },
      );
    }
    throw err;
  }
}

/**
 * Skips validation only in local dev when neither native xmllint nor xmllint-wasm is usable.
 * When `CI=true`, validation always runs and failures fail the test.
 */
export async function validateXmlAgainstXsdIfAvailable(xml: string, xsdPath: string): Promise<void> {
  const inCi = process.env.CI === 'true' || process.env.CI === '1';
  try {
    await validateXmlAgainstXsd(xml, xsdPath);
  } catch (err) {
    if (inCi) throw err;
    const message = err instanceof Error ? err.message : String(err);
    if (message.startsWith('No XSD validator available')) return;
    throw err;
  }
}