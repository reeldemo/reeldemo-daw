# Reeldemo DAW

**Reeldemo DAW: AI suggests. You decide.**

Desktop-first digital audio workstation with built-in AI generation, an MCP tool server, and Electron packaging. The arrangement model and command bus are engine-agnostic so the UI, agents, and offline render pipeline share one session.

## Features

- **MIDI** — import and export standard MIDI files
- **Audio** — import and export WAV (mixdown and interchange)
- **Stems** — multi-track stem export
- **DAWproject** — import and export [DAWproject](https://github.com/bitwig/dawproject) for cross-DAW project exchange
- **AI Diff** — AI and agent command batches are staged for review before apply (you stay in control)

## AI

Music and arrangement suggestions are **Built with MiniMax M3.1-Flash**. The product uses **AI** features throughout. Optional cloud token features may be offered for monetisation; local editing and the open-source codebase remain MIT.

## Development

Requirements: Node 20+, pnpm 9+.

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

### Browser dev shell (renderer only)

The React renderer can run in a browser for fast UI work; the command bus uses an in-memory session (not IPC).

```bash
pnpm --filter @reeldemo/app dev
```

### Desktop (Electron)

Build packages and the renderer, then launch Electron (main process owns the command bus and IPC):

```bash
pnpm build
pnpm --filter @reeldemo/app build
VITE_DEV_SERVER_URL=http://127.0.0.1:5173 pnpm --filter @reeldemo/app dev &
VITE_DEV_SERVER_URL=http://127.0.0.1:5173 pnpm --filter @reeldemo/desktop dev
```

### MCP stdio server

Shares the same tool surface as the UI:

```bash
pnpm --filter @reeldemo/mcp build
node packages/mcp/dist/cli.js
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [CONTRIBUTING.md](CONTRIBUTING.md). For audible desktop playback with the li binary, see [docs/NATIVE_ENGINE.md](docs/NATIVE_ENGINE.md).

## License

This repository is [MIT](LICENSE).

The li engine (**reeldemo-engine**) is also MIT, like the core, SDK, and plugin packages in this monorepo. It lives in a **separate repository** (not vendored here). Monetisation is planned via optional cloud token features, not proprietary engine licensing.

## Issues

User stories and epics are tracked in GitHub issues in this repo.