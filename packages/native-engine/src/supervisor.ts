import { spawn, type ChildProcess } from 'node:child_process';
import { access } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';

import {
  createFrameReader,
  encodePing,
  MessageType,
  type DecodedMessage,
} from '@reeldemo/engine-protocol';

import type { NativeEngineConfig } from './config.js';

export type EngineSupervisorEvents = {
  onStdout?: (messages: DecodedMessage[]) => void;
  onStderr?: (chunk: Buffer) => void;
  onRestart?: (attempt: number) => void;
  onExit?: (code: number | null, signal: NodeJS.Signals | null) => void;
};

export class EngineSupervisor {
  private child: ChildProcess | null = null;
  private reader = createFrameReader();
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private pingDeadline: ReturnType<typeof setTimeout> | null = null;
  private restarts = 0;
  private stopping = false;
  private pendingPingId: number | null = null;
  private nextCorrelationId = 1;

  constructor(
    private readonly binaryPath: string,
    private readonly config: NativeEngineConfig,
    private readonly events: EngineSupervisorEvents = {},
  ) {}

  get isRunning(): boolean {
    return this.child !== null && this.child.exitCode === null;
  }

  async start(): Promise<void> {
    if (this.isRunning) return;
    const mode = this.binaryPath.endsWith('.mjs') || this.binaryPath.endsWith('.js')
      ? fsConstants.R_OK
      : fsConstants.X_OK;
    await access(this.binaryPath, mode).catch(() => {
      throw new Error(`engine binary not found: ${this.binaryPath}`);
    });
    this.stopping = false;
    this.spawnChild();
    this.startHealthPing();
  }

  async stop(): Promise<void> {
    this.stopping = true;
    this.clearPingTimers();
    const child = this.child;
    this.child = null;
    this.reader.reset();
    if (!child) return;

    await new Promise<void>((resolve) => {
      const finish = () => resolve();
      child.once('exit', finish);
      child.kill('SIGTERM');
      const killTimer = setTimeout(() => {
        child.kill('SIGKILL');
      }, 2_000);
      child.once('exit', () => clearTimeout(killTimer));
    });
  }

  writeFrame(frame: Uint8Array): void {
    if (!this.child?.stdin?.writable) {
      throw new Error('engine stdin not writable');
    }
    this.child.stdin.write(frame);
  }

  private spawnChild(): void {
    this.reader.reset();
    const isScript =
      this.binaryPath.endsWith('.mjs') || this.binaryPath.endsWith('.js');
    this.child = isScript
      ? spawn(process.execPath, [this.binaryPath], {
          stdio: ['pipe', 'pipe', 'pipe'],
          env: { ...process.env },
        })
      : spawn(this.binaryPath, [], {
          stdio: ['pipe', 'pipe', 'pipe'],
          env: { ...process.env },
        });

    this.child.stdout?.on('data', (buf: Buffer) => {
      try {
        const messages = this.reader.push(new Uint8Array(buf));
        if (messages.length > 0) {
          for (const message of messages) {
            if (message.type === MessageType.Pong && this.pendingPingId === message.correlationId) {
              this.clearPingDeadline();
              this.pendingPingId = null;
            }
          }
          this.events.onStdout?.(messages);
        }
      } catch (error) {
        this.events.onStderr?.(Buffer.from(String(error), 'utf8'));
      }
    });

    this.child.stderr?.on('data', (chunk: Buffer) => {
      this.events.onStderr?.(chunk);
    });

    this.child.on('exit', (code, signal) => {
      this.events.onExit?.(code, signal);
      if (!this.stopping && this.restarts < this.config.maxRestarts) {
        this.restarts += 1;
        this.events.onRestart?.(this.restarts);
        this.spawnChild();
      }
    });
  }

  private startHealthPing(): void {
    this.clearPingTimers();
    this.pingTimer = setInterval(() => this.sendPing(), this.config.pingIntervalMs);
    void this.sendPing();
  }

  private sendPing(): void {
    if (!this.isRunning) return;
    const id = this.nextCorrelationId++;
    this.pendingPingId = id;
    this.clearPingDeadline();
    this.pingDeadline = setTimeout(() => {
      if (this.pendingPingId === id) {
        this.pendingPingId = null;
        void this.restartForHealth();
      }
    }, this.config.pingTimeoutMs);
    this.writeFrame(encodePing(id));
  }

  private async restartForHealth(): Promise<void> {
    if (this.stopping) return;
    const child = this.child;
    if (child) {
      child.kill('SIGKILL');
    }
  }

  private clearPingDeadline(): void {
    if (this.pingDeadline) {
      clearTimeout(this.pingDeadline);
      this.pingDeadline = null;
    }
  }

  private clearPingTimers(): void {
    this.clearPingDeadline();
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}