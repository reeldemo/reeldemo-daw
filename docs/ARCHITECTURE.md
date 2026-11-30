# Reeldemo DAW — architecture (M1)

## Goals

Desktop-first Electron app with a **single command bus** shared by the UI, built-in AI generator, and MCP tools. The arrangement model and undo stack are engine-agnostic so the real-time audio backend and Python offline pipeline can plug in later.

## Packages

| Package | Role |
|---------|------|
| `@reeldemo/core` | Project model (tracks, clips, MIDI notes, tempo), JSON serialisation, snapshot undo/redo, `LicenseGate` stub |
| `@reeldemo/commands` | Typed commands, bus, `DawSession`, AI Diff staging, activity log, job stubs, stub AI generator |
| `@reeldemo/mcp` | MCP stdio server exposing one tool per command (+ `get_job` / `cancel_job` stubs) |
| `@reeldemo/ipc` | Electron IPC channel names and renderer `IpcApi` types |
| `@reeldemo/audio` | Pluggable `AudioEngine`; Web Audio preview in renderer |
| `@reeldemo/engine-protocol` | Stdio frame codec, `RenderRequest` wire format, `projectToRenderRequest` sync |
| `@reeldemo/native-engine` | Spawn/supervise `reeldemo-engine` binary; `NativeRenderEngine` offline render |
| `@reeldemo/python-engine` | Sidecar interface stub (numpy pipeline from `reeldemo-ableton` later) |
| `@reeldemo/ai-provider` | OpenAI-compatible AI client, sketch schema, command-bus job integration (MIT) |
| `@reeldemo/music-theory` | Ported harmony/groove/post-process from reeldemo-ableton (MIT) |
| `@reeldemo/app` | Desktop UI shell (approved 2026-11-30 direction: timeline center, inspector right, collapsible AI sidebar) |
| `@reeldemo/desktop` | Electron main + preload; hosts session, IPC, optional MCP stdio mode |

## Process model (desktop)

```
┌─────────────────────────────────────┐
│ Electron main                       │
│  DawSession (command bus + history) │
│  NativeRenderEngine (file transport) │
│  ipcMain handlers + render IPC      │
│  optional: MCP stdio (REELDEMO_…)     │
└──────────────┬──────────────────────┘
               │ IPC
┌──────────────▼──────────────────────┐
│ Renderer (React / Vite)              │
│  Prompt bar → stub AI generator      │
│  AI Diff review                      │
│  RenderedBufferPlayer (Web Audio PCM) │
│  Web Audio preview (dev web only)    │
└─────────────────────────────────────┘
```

Browser dev mode instantiates `DawSession` in the renderer for parity testing without Electron.

## AI Diff vs direct apply

Default: `aiApplyMode: 'ai-diff'`. AI and agent command batches are staged; the user accepts or rejects atomically. Direct apply is available by setting `aiApplyMode` to `'direct'` (exposed via IPC for future settings UI).

## Licensing

Repository code is [MIT](../LICENSE). The li engine (**reeldemo-engine**) is MIT as well and lives in a separate repository. Product gating (unchanged in M1): `LicenseGate` — after trial, **export** and **AI generation** lock; editing remains free. M1 uses `StubLicenseGate` (trial always active). Optional cloud token features are the intended monetisation path, not proprietary engine licensing.

## Open product decisions (unchanged in code)

- Final visual design (Figma / Mobbin study in flight).
- Bundling Python pipeline from `reeldemo-ableton` into the desktop artifact.
- Native vs Web Audio for low-latency production playback.