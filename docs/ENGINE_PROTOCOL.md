# Native AI engine protocol (v1)

TypeScript clients use `@reeldemo/engine-protocol`; supervision lives in `@reeldemo/native-engine`.

## Production: file render transport

The desktop app spawns the li binary **once per offline render**:

```text
reeldemo-engine --render-file <request.bin> <out.wav>
```

- **Input:** one on-disk frame: `[u32 bodyByteLength LE][u32 version=1][u32 type=3][i32 body…]`.
- **Output (success):** canonical 44-byte RIFF stereo s16le WAV (or headerless `.raw`).
- **Output (failure):** Error frame (type **6**) written to the output path; non-zero exit (codes 2–8).
- **Working directory:** engine repo root (`REELDEMO_ENGINE_DIR`).

`NativeRenderEngine` maps DAW projects with `projectToRenderRequest` (tempo map v3 → samples, gain/pan/mute/solo, MIDI notes).

## Experimental: stdio (mock only)

`packages/native-engine/scripts/mock-engine.mjs` implements Ping/Pong and chunked RenderRequest over stdin/stdout for CI and local tests when passed explicitly as `REELDEMO_ENGINE_BINARY`. The desktop app does **not** default to this mock.

## Frame envelope

| Offset (bytes) | Field | Type | Description |
|----------------|-------|------|-------------|
| 0 | `bodyLength` | i32 LE | Byte length of the remainder of the frame (≥ 8) |
| 4 | `protocolVersion` | i32 LE | Must be `1` (`ENGINE_PROTOCOL_VERSION`) |
| 8 | `messageType` | i32 LE | See message table |
| 12 | `payload` | varies | Message body (i32 fields and/or raw PCM) |

**Limits:** `MAX_FRAME_BYTES = 16_777_216`. Frames larger than this are rejected.

## Messages

| ID | Name | Payload (all i32 LE unless noted) |
|----|------|-------------------------------------|
| 1 | **Ping** | `correlationId` |
| 2 | **Pong** | `correlationId` (matches Ping) |
| 3 | **RenderRequest** | `sampleRate`, `lengthSamples`, `trackCount`, then per track: `instrumentId`, `param0..3`, `gainMilli`, `panMilli`, `mute`, `solo`, `noteCount`, then per note: `startSample`, `lengthSamples`, `pitch`, `velocity` |
| 4 | **RenderChunk** | `offsetSamples`, `channels`, `sampleCount` (interleaved int16 count), then **PCM16 interleaved** little-endian (`sampleCount` × 2 bytes) |
| 5 | **RenderDone** | `totalSamples` (per channel), `channels` |
| 6 | **Error** | `code`, `messageLength`, then `messageLength` UTF-16 code units as i32 code points |

### Render flow (stdio mock)

1. Host writes **RenderRequest**.
2. Engine streams one or more **RenderChunk** messages (stereo interleaved PCM16 by default in the mock).
3. Engine writes **RenderDone** when the buffer is complete.

## Project → RenderRequest (`EngineSync`)

`projectToRenderRequest` in `@reeldemo/engine-protocol` maps `@reeldemo/core` `Project` data:

- **Tempo → samples:** `beatsToSamplesWithTempoMap` over schema v3 `tempoMap`.
- **Tracks:** `instrumentId` (default `0`), four `params`, `gainMilli` from track volume, `panMilli` (center `0`), `mute`/`solo` flags with standard solo-in-group muting.
- **Notes:** MIDI clips flattened to `startSample` / `lengthSamples` / `pitch` / `velocity`.

## Configuration

| Variable | Purpose |
|----------|---------|
| `REELDEMO_ENGINE_BINARY` | Path to the native executable or an explicit mock `.mjs`. |
| `REELDEMO_ENGINE_DIR` | Repo root for file-mode renders. |

If no binary is configured, `NativeRenderEngine` falls back to the TypeScript WAV stub renderer.

## References

- [NATIVE_ENGINE.md](./NATIVE_ENGINE.md) — build and desktop env vars.
- `reeldemo-engine/docs/daw-transport.md` — authoritative file-mode contract.