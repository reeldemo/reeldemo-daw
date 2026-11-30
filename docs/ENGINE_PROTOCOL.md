# Native AI engine stdio protocol (R0)

Electron main spawns the offline `reeldemo-engine` process with **stdin/stdout pipes only** (no TCP, no listening port). TypeScript clients use `@reeldemo/engine-protocol`; supervision lives in `@reeldemo/native-engine`. Until the real binary ships, CI runs against `packages/native-engine/scripts/mock-engine.mjs`.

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

### Render flow

1. Host writes **RenderRequest**.
2. Engine streams one or more **RenderChunk** messages (stereo interleaved PCM16 by default in the mock).
3. Engine writes **RenderDone** when the buffer is complete.

### Health

The host sends **Ping** on an interval; the engine must answer **Pong** before the ping timeout. `@reeldemo/native-engine` restarts the child on timeout or crash (bounded retries) and shuts down with SIGTERM.

## Project → RenderRequest (`EngineSync`)

`projectToRenderRequest` in `@reeldemo/engine-protocol` maps `@reeldemo/core` `Project` data:

- **Tempo → samples:** `beatsToSamples(beat, tempoBpm, sampleRate)` is the only tested conversion.
- **Tracks:** `instrumentId` (default `0`), four `params`, `gainMilli` from track volume, `panMilli` (center `0`), `mute`/`solo` flags with standard solo-in-group muting.
- **Notes:** MIDI clips flattened to `startSample` / `lengthSamples` / `pitch` / `velocity`.

## Configuration

| Variable | Purpose |
|----------|---------|
| `REELDEMO_ENGINE_BINARY` | Path to the native executable. If missing or not runnable, `NativeRenderEngine` falls back to the existing WAV stub renderer. |

## Mock engine (CI)

`node packages/native-engine/scripts/mock-engine.mjs` implements Ping/Pong and a sine-wave **RenderRequest** handler for Linux self-hosted CI. Production uses the separate `reeldemo-engine` repository (not part of this monorepo).