# Contributing

Thanks for helping improve Reeldemo DAW.

## Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io/) 9+ (see `packageManager` in the root `package.json`)

## Checks

From the repository root after `pnpm install`:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

CI runs the same steps plus `node scripts/check-production-licenses.mjs`.

## Dependency licences (production)

Production dependencies must use permissive licences only, for example **MIT**, **BSD-2-Clause**, **BSD-3-Clause**, **ISC**, **Apache-2.0**, **0BSD**, **Zlib**, or **Unlicense**.

**Not allowed:** **GPL**, **AGPL**, **LGPL**, other copyleft licences, or **non-commercial** terms.

The allow list and enforcement logic live in [`scripts/check-production-licenses.mjs`](scripts/check-production-licenses.mjs). Add documented package-level exceptions there only when legal review requires it.

## Pull requests

- Target `main` with a focused change and a clear description.
- Keep behaviour changes separate from drive-by refactors when possible.