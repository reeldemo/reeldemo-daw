# Reeldemo DAW

AI-first DAW with built-in generator and MCP server (**desktop-first** via Electron).

## Development

Requirements: Node 20+, pnpm 9+.

```bash
pnpm install
pnpm build
pnpm test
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

MCP stdio server (shares the same tool surface as the UI):

```bash
pnpm --filter @reeldemo/mcp build
node packages/mcp/dist/cli.js
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Milestone M1

Engine-agnostic core: project model, command bus, AI Diff, MCP parity, minimal provisional UI shell, Web Audio preview, Electron desktop entrypoint. Python generation pipeline is interface-only (not bundled yet).

## License

MIT — see [LICENSE](LICENSE).

The native audio engine (planned) may be licensed separately; that licence is still open.

## Issues

User stories and epic: GitHub issues #1–#26 in this repo.