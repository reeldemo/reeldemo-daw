#!/usr/bin/env node
/**
 * CI licence gate: production dependency tree must use allow-listed SPDX identifiers.
 * Run from repo root after `pnpm install`.
 */
import { execFileSync } from 'node:child_process';

/** Permissive licences allowed in the MIT app (Julian interop plan + Unlicense). */
const ALLOWED = new Set([
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'Zlib',
  'Unlicense',
]);

/**
 * Explicit exceptions: package name → documented reason (any version).
 * Use sparingly; CI fails on any other non-allowed licence bucket.
 */
const PACKAGE_ALLOWLIST = {
  // 'example-pkg': 'Dual-licensed; we consume under MIT — legal review YYYY-MM-DD',
};

const raw = execFileSync('pnpm', ['licenses', 'list', '--json', '-P'], { encoding: 'utf8' });
const byLicense = JSON.parse(raw);

const violations = [];

for (const [license, packages] of Object.entries(byLicense)) {
  if (ALLOWED.has(license)) continue;
  for (const pkg of packages ?? []) {
    if (PACKAGE_ALLOWLIST[pkg.name]) continue;
    violations.push({ name: pkg.name, license, path: pkg.paths?.[0] });
  }
}

if (violations.length) {
  console.error('License gate failed — forbidden licences in production tree:\n');
  for (const v of violations) {
    console.error(`  ${v.name}: ${v.license} (${v.path ?? '?'})`);
  }
  console.error('\nAllowed SPDX buckets:', [...ALLOWED].join('; '));
  console.error('Document package exceptions in PACKAGE_ALLOWLIST in scripts/check-production-licenses.mjs');
  process.exit(1);
}

const pkgCount = Object.values(byLicense).reduce((n, arr) => n + (arr?.length ?? 0), 0);
console.log(`License gate OK (${pkgCount} production packages, ${Object.keys(byLicense).length} licence groups).`);