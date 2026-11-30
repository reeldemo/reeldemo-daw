import { app, BrowserWindow } from 'electron';
import type { WebContents } from 'electron';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { DawSession } from '@reeldemo/commands';
import { startMcpStdio } from '@reeldemo/mcp';

import { createNativeRenderEngine } from './engine-host.js';
import { registerIpcHandlers } from './ipc-handlers.js';

const isDev = !app.isPackaged;
const runMcp = process.env.REELDEMO_MCP_STDIO === '1';
const smokeMain = process.argv.includes('--reeldemo-smoke');

let mainWindow: BrowserWindow | null = null;

function rendererUrl(): string {
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    return process.env.VITE_DEV_SERVER_URL;
  }
  const rendererRoot = isDev
    ? path.join(__dirname, '../../app/dist/index.html')
    : path.join(process.resourcesPath, 'renderer/index.html');
  return pathToFileURL(rendererRoot).href;
}

interface SmokeCapture {
  consoleErrors: string[];
  assetFails: string[];
  failedLoad: string | null;
  renderGone: string | null;
}

function attachSmokeInstrumentation(win: BrowserWindow): SmokeCapture {
  const state: SmokeCapture = {
    consoleErrors: [],
    assetFails: [],
    failedLoad: null,
    renderGone: null,
  };
  const wc = win.webContents;
  const filter = { urls: ['*://*/*'] };
  wc.session.webRequest.onCompleted(filter, (details) => {
    if (details.statusCode >= 400 && details.resourceType !== 'mainFrame') {
      state.assetFails.push(`${details.statusCode} ${details.url}`);
    }
  });
  wc.on('console-message', (_event, level, message) => {
    if (level >= 2) state.consoleErrors.push(message);
  });
  wc.on('did-fail-load', (_event, code, desc, url, isMainFrame) => {
    if (isMainFrame) state.failedLoad = `${code} ${desc} (${url})`;
  });
  wc.on('preload-error', (_event, preloadPath, error) => {
    state.consoleErrors.push(`preload ${preloadPath}: ${error.message}`);
  });
  wc.on('render-process-gone', (_event, details) => {
    state.renderGone = details.reason;
  });
  return state;
}

async function waitForRootMounted(wc: WebContents, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await wc.executeJavaScript(
      'Boolean(document.getElementById("root")?.childElementCount)',
      true,
    );
    if (ok) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('smoke: #root did not mount (no child elements)');
}

async function assertSmokeRenderer(win: BrowserWindow, capture: SmokeCapture): Promise<void> {
  if (capture.failedLoad) throw new Error(`smoke: did-fail-load ${capture.failedLoad}`);
  if (capture.renderGone) throw new Error(`smoke: render-process-gone ${capture.renderGone}`);
  if (capture.assetFails.length > 0) {
    throw new Error(`smoke: failed assets ${capture.assetFails.slice(0, 5).join('; ')}`);
  }
  if (capture.consoleErrors.length > 0) {
    throw new Error(`smoke: console errors ${capture.consoleErrors.slice(0, 5).join('; ')}`);
  }

  await waitForRootMounted(win.webContents);

  const hasPreloadApi = await win.webContents.executeJavaScript(
    'Boolean(window.reeldemoDaw && typeof window.reeldemoDaw.getProject === "function")',
    true,
  );
  if (!hasPreloadApi) {
    throw new Error('smoke: preload API (window.reeldemoDaw) missing');
  }

  const hasVisibleChrome = await win.webContents.executeJavaScript(
    'Boolean(document.body?.innerText?.includes("Reeldemo"))',
    true,
  );
  if (!hasVisibleChrome) {
    throw new Error('smoke: Reeldemo shell text not found — UI likely blank');
  }

  const screenshotPath = process.env.REELDEMO_SMOKE_SCREENSHOT?.trim();
  if (screenshotPath) {
    win.show();
    await new Promise((r) => setTimeout(r, 750));
    const image = await win.capturePage();
    await writeFile(screenshotPath, image.toPNG());
  }
}

async function createWindow(session: DawSession): Promise<void> {
  registerIpcHandlers(session);

  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    backgroundColor: '#0a0a0a',
    title: 'Reeldemo DAW',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    show: false,
  });

  const smokeCapture = smokeMain ? attachSmokeInstrumentation(win) : undefined;
  if (!smokeMain) {
    win.once('ready-to-show', () => win.show());
  }
  await win.loadURL(rendererUrl());
  if (smokeCapture) {
    await assertSmokeRenderer(win, smokeCapture);
  }
  mainWindow = win;
  win.on('closed', () => {
    mainWindow = null;
  });
}

async function createDesktopSession(): Promise<DawSession> {
  const renderEngine = createNativeRenderEngine();
  const session = new DawSession(undefined, { renderEngine });
  await session.connectRenderEngine();
  return session;
}

function installSmokeFailHandlers(): void {
  process.on('unhandledRejection', (reason) => {
    console.error('smoke: unhandled rejection', reason);
    app.exit(1);
  });
  process.on('uncaughtException', (err) => {
    console.error('smoke: uncaught exception', err);
    app.exit(1);
  });
}

async function runSmokeMain(session: DawSession): Promise<void> {
  await createWindow(session);
  if (!mainWindow) {
    throw new Error('smoke: BrowserWindow not created');
  }
}

app.whenReady().then(async () => {
  if (smokeMain) {
    installSmokeFailHandlers();
    try {
      const session = await createDesktopSession();
      await runSmokeMain(session);
      app.exit(0);
    } catch (err) {
      console.error('smoke: failed', err);
      app.exit(1);
    }
    return;
  }
  if (runMcp) {
    const session = await createDesktopSession();
    await startMcpStdio(session);
    return;
  }
  const session = await createDesktopSession();
  await createWindow(session);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null && !runMcp) {
    void createDesktopSession().then((session) => createWindow(session));
  }
});