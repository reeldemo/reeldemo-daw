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

## Canonical types

`InteropProject`, `ImportReport`, and related types are exported from this package only — format PRs (**interop-midi**, **interop-dawproject**) should depend on `@reeldemo/interop-core` instead of duplicating types.

Field names match core schema v3: `positionBeat` (tempo, markers), `positionBar` (time signatures).

## Core mapping

- **`projectToInterop` / `mergeInteropIntoProject`**: full mapping for **core schema v3** — tempo map, time-signature map, markers, `audio` tracks/clips, MIDI.

## Built-in test format

- Extension **`.reelinterop`** / **`.interop.json`**: JSON `InteropProject` for tests and golden files (not for users).

## Init

Import `./init.js` once before using `getInteropRegistry()` (done from `@reeldemo/commands`).