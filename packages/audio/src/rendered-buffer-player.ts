export interface RenderedPcmPayload {
  sampleRate: number;
  channels: number;
  /** Number of frames (per channel). */
  frameLength: number;
  /** Interleaved int16 PCM. */
  pcm: ArrayBuffer;
}

export type PlaybackState = 'stopped' | 'playing' | 'paused';

export class RenderedBufferPlayer {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private payload: RenderedPcmPayload | null = null;
  private loop = false;
  private playbackStartCtxTime = 0;
  private playbackStartFrame = 0;
  private state: PlaybackState = 'stopped';

  setLoop(enabled: boolean): void {
    this.loop = enabled;
    if (this.source) {
      this.source.loop = enabled;
      if (enabled && this.payload) {
        this.source.loopStart = 0;
        this.source.loopEnd = this.payload.frameLength / this.payload.sampleRate;
      }
    }
  }

  getLoop(): boolean {
    return this.loop;
  }

  getState(): PlaybackState {
    return this.state;
  }

  getPayload(): RenderedPcmPayload | null {
    return this.payload;
  }

  async setBuffer(payload: RenderedPcmPayload): Promise<void> {
    const wasPlaying = this.state === 'playing';
    const frame = wasPlaying ? this.getPlayheadFrame() : 0;
    await this.stop();
    this.payload = payload;
    if (wasPlaying) {
      await this.play({ startFrame: frame });
    }
  }

  /** Sample-accurate playhead in frames (first channel). */
  getPlayheadFrame(): number {
    if (!this.ctx || this.state !== 'playing' || !this.payload) {
      return this.playbackStartFrame;
    }
    const elapsed = this.ctx.currentTime - this.playbackStartCtxTime;
    const advanced = Math.floor(elapsed * this.payload.sampleRate);
    let frame = this.playbackStartFrame + advanced;
    if (this.loop && this.payload.frameLength > 0) {
      frame = frame % this.payload.frameLength;
    } else {
      frame = Math.min(frame, this.payload.frameLength);
    }
    return frame;
  }

  beatToFrame(beat: number, tempo: number): number {
    if (!this.payload) return 0;
    return Math.floor((beat * 60 * this.payload.sampleRate) / tempo);
  }

  async play(options?: { startFrame?: number }): Promise<void> {
    if (!this.payload) return;
    if (typeof globalThis.AudioContext === 'undefined') {
      throw new Error('Web Audio API not available');
    }
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    await this.stopInternal();
    const startFrame = options?.startFrame ?? 0;
    const buffer = this.toAudioBuffer(this.payload);
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    src.buffer = buffer;
    src.loop = this.loop;
    if (this.loop) {
      src.loopStart = 0;
      src.loopEnd = buffer.duration;
    }
    src.connect(gain);
    gain.connect(this.ctx.destination);
    const when = this.ctx.currentTime + 0.02;
    const offsetSec = startFrame / this.payload.sampleRate;
    src.start(when, offsetSec);
    this.source = src;
    this.gain = gain;
    this.playbackStartCtxTime = when - offsetSec;
    this.playbackStartFrame = startFrame;
    this.state = 'playing';
    src.onended = () => {
      if (!this.loop) {
        this.state = 'stopped';
        this.source = null;
      }
    };
  }

  async stop(): Promise<void> {
    await this.stopInternal();
    this.state = 'stopped';
    this.playbackStartFrame = 0;
  }

  private async stopInternal(): Promise<void> {
    if (this.source) {
      try {
        this.source.stop();
      } catch {
        /* already stopped */
      }
      this.source.disconnect();
      this.source = null;
    }
    if (this.gain) {
      this.gain.disconnect();
      this.gain = null;
    }
  }

  async disconnect(): Promise<void> {
    await this.stop();
    if (this.ctx) {
      await this.ctx.close();
      this.ctx = null;
    }
    this.payload = null;
  }

  private toAudioBuffer(payload: RenderedPcmPayload): AudioBuffer {
    const ctx = this.ctx!;
    const { sampleRate, channels, frameLength, pcm } = payload;
    const audio = ctx.createBuffer(channels, frameLength, sampleRate);
    const int16 = new Int16Array(pcm);
    for (let c = 0; c < channels; c++) {
      const channel = audio.getChannelData(c);
      for (let f = 0; f < frameLength; f++) {
        const s = int16[f * channels + c]! / 32_767;
        channel[f] = s;
      }
    }
    return audio;
  }
}