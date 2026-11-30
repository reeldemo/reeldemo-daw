# @reeldemo/interop-core

MIT TypeScript package: shared **interop** layer for Reeldemo DAW import/export.

## Purpose

- **`InteropProject`**: tempo/time-signature events, markers, tracks, MIDI and audio clips — the intermediate representation format packages convert to/from.
- **`ImportReport`**: every import lists mapped fields, dropped data, and warnings.
- **`InteropRegistry`**: maps file extensions → importers/exporters. Other interop PRs register formats here.
- **`buildImportPreview`**: merge import into a staged core `Project` for AI-Diff-style review (never writes directly).
- **`runGoldenRoundTrip`**: reusable golden-file round-trip harness for format packages.

## Registry API (for format packages)

```ts
import { getInteropRegistry } from '@reeldemo/interop-core';
import '@reeldemo/interop-core/init'; // once in app/commands entry

const registry = getInteropRegistry();
registry.registerImporter({
  formatId: 'midi',
  extensions: ['mid', 'midi'],
  importFile(fileName, data) {
    // parse → InteropProject + ImportReport
    return { project, report };
  },
});
```

Importers receive **`Uint8Array`** only (no Electron). Exporters return **`Uint8Array`**.

## Core mapping

- **`projectToInterop` / `mergeInteropIntoProject`**: map between **core schema v2** and `InteropProject`.
- When **schema v3** (I0) lands: extend mapping for tempo maps, marker storage, and `audio` track type; interop types already model those fields.

## Built-in test format

- Extension **`.reelinterop`** / **`.interop.json`**: JSON `InteropProject` for tests and golden files (not for users).

## Init

Import `./init.js` once before using `getInteropRegistry()` (done from `@reeldemo/commands`).