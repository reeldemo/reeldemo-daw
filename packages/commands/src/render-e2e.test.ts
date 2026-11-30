import { Buffer } from 'node:buffer';

import {
  addClip,
  addTrack,
  createEmptyProject,
  createId,
  defaultTrackFields,
  TrialLicenseGate,
} from '@reeldemo/core';
import { wavIsRiff, readWavDataByteLength, readWavSampleRate } from '@reeldemo/audio';
import { defaultMockEnginePath, NativeRenderEngine } from '@reeldemo/native-engine';
import { describe, expect, it } from 'vitest';

import { DawSession } from './session.js';

function sessionWithNotes() {
  const future = new Date();
  future.setDate(future.getDate() + 7);
  const engine = new NativeRenderEngine({
    binaryPath: defaultMockEnginePath(),
    pingIntervalMs: 120_000,
  });
  const session = new DawSession(createEmptyProject('E2E'), {
    license: new TrialLicenseGate(future.toISOString()),
    renderEngine: engine,
  });
  const project = session.getProject();
  const track = addTrack(project, {
    id: 't1',
    name: 'Keys',
    color: '#8af',
    muted: false,
    solo: false,
    volume: 1,
    ...defaultTrackFields('Keys', 'synth'),
  });
  addClip(project, {
    id: 'c1',
    name: 'Clip',
    kind: 'midi',
    trackId: track.id,
    startBeat: 0,
    lengthBeats: 4,
    notes: [
      {
        id: createId('note'),
        pitch: 60,
        startBeat: 0,
        durationBeats: 2,
        velocity: 100,
      },
    ],
  });
  return session;
}

describe('render playback and export e2e (mock engine)', () => {
  it('play path render yields non-empty PCM', async () => {
    const session = sessionWithNotes();
    await session.connectRenderEngine();
    const { render } = await session.renderPlaybackBuffer();
    const samples = render.samples as Int16Array;
    expect(samples.length).toBeGreaterThan(0);
    const energy = samples.reduce((acc, s) => acc + Math.abs(s), 0);
    expect(energy).toBeGreaterThan(0);
    await session.disconnectRenderEngine();
  });

  it('export produces valid RIFF at expected sample rate', async () => {
    const session = sessionWithNotes();
    await session.connectRenderEngine();
    const out = await session.exportProject({ bitDepth: 16 });
    expect(out.data).toBeTruthy();
    const bytes = Buffer.from(out.data, 'base64');
    const wav = new Uint8Array(bytes);
    expect(wavIsRiff(wav)).toBe(true);
    expect(readWavSampleRate(wav)).toBe(44_100);
    expect(readWavDataByteLength(wav)).toBeGreaterThan(0);
    const out24 = await session.exportProject({ bitDepth: 24 });
    expect(wavIsRiff(new Uint8Array(Buffer.from(out24.data, 'base64')))).toBe(true);
    await session.disconnectRenderEngine();
  });

  it('restarts render after supervisor crash', async () => {
    const session = sessionWithNotes();
    await session.connectRenderEngine();
    const engine = session.renderEngine as NativeRenderEngine;
    const supervisor = (
      engine as unknown as { supervisor: { child: { kill: (s: string) => void } | null } }
    ).supervisor;
    supervisor?.child?.kill('SIGKILL');
    await new Promise((r) => setTimeout(r, 250));
    const { render } = await session.renderPlaybackBuffer();
    expect((render.samples as Int16Array).length).toBeGreaterThan(0);
    await session.disconnectRenderEngine();
  });

  it('falls back without an engine binary', async () => {
    const engine = new NativeRenderEngine({ binaryPath: '/nonexistent/reeldemo-engine' });
    const session = new DawSession(createEmptyProject(), { renderEngine: engine });
    await session.connectRenderEngine();
    expect(session.renderEngine.isStubRender()).toBe(true);
    const out = await session.exportProject();
    expect(out.stub).toBe(true);
    expect(wavIsRiff(new Uint8Array(Buffer.from(out.data, 'base64')))).toBe(true);
  });
});