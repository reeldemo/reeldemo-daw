# Native li engine (file render)

Production offline audio uses **`reeldemo-engine`** from [reeldemo/reeldemo-engine](https://github.com/reeldemo/reeldemo-engine) via the **file render transport** (`--render-file`). TCP stdio mode remains experimental in the engine repo and is not used by this desktop app.

## Environment

| Variable | Purpose |
|----------|---------|
| `REELDEMO_ENGINE_BINARY` | Absolute path to the `reeldemo-engine` executable (e.g. `…/reeldemo-engine/build/reeldemo-engine`). |
| `REELDEMO_ENGINE_DIR` | Engine repo root for file-mode `cwd` (must contain `assets/`). Inferred as the parent of `build/` when omitted. |

When neither variable points at a runnable binary, Electron falls back to the in-process WAV stub. CI unit tests use explicit mocks; the mock stdio script is **not** started automatically by the desktop app.

## Build the engine (pinned reference)

Pin `reeldemo-engine` at `61ee00685254b549c1402eb913254d15a17c0353` and follow that repo’s **build docs** and CI workflow (`.github/workflows/ci.yml`): install toolchain deps, build the **li compiler (lic)** at pin `f577dd42`, run `gen_dsp_tables` / `gen_outbound_assets`, then compile `src/engine.li` to `build/reeldemo-engine`. File-mode contract: `reeldemo-engine/docs/daw-transport.md`.

## Run the desktop app with real audio

```bash
pnpm install && pnpm build
export REELDEMO_ENGINE_BINARY="$PWD/../reeldemo-engine/build/reeldemo-engine"
export REELDEMO_ENGINE_DIR="$PWD/../reeldemo-engine"
pnpm --filter @reeldemo/desktop dev
```

Press **Play** or export a mixdown — PCM is rendered by the li wavetable binary. The transport bar shows which backend is active (`native-file`, mock, or stub).

## Integration test (optional locally)

```bash
export REELDEMO_ENGINE_BINARY=…
export REELDEMO_ENGINE_DIR=…
pnpm --filter @reeldemo/native-engine test -- src/native-engine.integration.test.ts
```

## Protocol reference

See [ENGINE_PROTOCOL.md](./ENGINE_PROTOCOL.md) and the engine repo’s `docs/daw-transport.md`.