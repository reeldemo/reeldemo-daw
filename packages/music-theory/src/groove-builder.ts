/**
 * Tribal off-beat groove patterns — ported from reeldemo-ableton `utils/groove_builder.py`.
 */

export type DrumEvent = readonly [startBeat: number, pitch: number, durationBeats: number, velocity: number];

export const KICK = 36;
export const CLAP = 39;
export const CHH = 42;
export const LOW_TOM = 45;
export const OHH = 46;
export const MID_TOM = 48;

function barCore(bar: number): DrumEvent[] {
  const b = bar * 4;
  const ev: DrumEvent[] = [];
  for (let beat = 0; beat < 4; beat++) {
    ev.push([b + beat, KICK, 0.1, beat === 0 ? 120 : 108]);
  }
  for (const eighth of [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5]) {
    const vel = eighth % 1.0 === 0.5 ? 90 : 72;
    ev.push([b + eighth, CHH, 0.05, vel]);
  }
  ev.push([b + 1.5, CLAP, 0.12, 106]);
  ev.push([b + 3.5, CLAP, 0.12, 100]);
  ev.push([b + 0.75, LOW_TOM, 0.1, 84]);
  ev.push([b + 2.75, LOW_TOM, 0.1, 78]);
  return ev;
}

function barDrive(bar: number): DrumEvent[] {
  const ev = [...barCore(bar)];
  const b = bar * 4;
  ev.push([b + 1.25, CHH, 0.04, 82]);
  ev.push([b + 3.25, CHH, 0.04, 82]);
  if (bar % 2 === 1) ev.push([b + 2.25, MID_TOM, 0.09, 80]);
  return ev;
}

function barSparse(bar: number): DrumEvent[] {
  const b = bar * 4;
  const ev: DrumEvent[] = [
    [b, KICK, 0.1, 118],
    [b + 2, KICK, 0.1, 108],
  ];
  for (const eighth of [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5]) {
    const vel = eighth % 1.0 === 0.5 ? 88 : 70;
    ev.push([b + eighth, CHH, 0.05, vel]);
  }
  ev.push([b + 1.5, CLAP, 0.12, 104]);
  ev.push([b + 3.5, CLAP, 0.12, 98]);
  if (bar === 3) ev.push([b + 3.75, OHH, 0.14, 68]);
  return ev;
}

function barRolling(bar: number): DrumEvent[] {
  const b = bar * 4;
  const ev: DrumEvent[] = [
    [b, KICK, 0.1, 118],
    [b + 2, KICK, 0.1, 108],
  ];
  for (const eighth of [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5]) {
    ev.push([b + eighth, CHH, 0.05, eighth % 1.0 === 0.5 ? 86 : 68]);
  }
  ev.push([b + 1.5, CLAP, 0.12, 104]);
  ev.push([b + 3.5, CLAP, 0.12, 98]);
  ev.push([b + 0.75, LOW_TOM, 0.09, 82]);
  ev.push([b + 2.75, MID_TOM, 0.09, 78]);
  if (bar >= 2) ev.push([b + 1.75, LOW_TOM, 0.08, 76]);
  if (bar === 3) {
    ev.push([b + 3.25, MID_TOM, 0.08, 80]);
    ev.push([b + 3.75, OHH, 0.14, 66]);
  }
  return ev;
}

function finishBars(barFn: (bar: number) => DrumEvent[], bars = 4): DrumEvent[] {
  const events: DrumEvent[] = [];
  for (let bar = 0; bar < bars; bar++) {
    events.push(...barFn(bar));
  }
  events.push([15.75, OHH, 0.14, 70]);
  return events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

export type GrooveVariantId =
  | 'offbeat_tribal'
  | 'offbeat_tribal_drive'
  | 'offbeat_tribal_sparse'
  | 'offbeat_tribal_rolling';

export function buildGroovesData(): Record<
  GrooveVariantId,
  { events: DrumEvent[]; durationBeats: number }
> {
  return {
    offbeat_tribal: { events: finishBars(barCore), durationBeats: 16 },
    offbeat_tribal_drive: { events: finishBars(barDrive), durationBeats: 16 },
    offbeat_tribal_sparse: { events: finishBars(barSparse), durationBeats: 16 },
    offbeat_tribal_rolling: { events: finishBars(barRolling), durationBeats: 16 },
  };
}

export function inferGrooveFromPrompt(prompt: string): GrooveVariantId {
  const low = prompt.toLowerCase();
  if (/\b(sparse|minimal)\b/.test(low)) return 'offbeat_tribal_sparse';
  if (/\b(drive|punchy|peak)\b/.test(low)) return 'offbeat_tribal_drive';
  if (/\b(rolling|hypnotic|tribal|offbeat|off-beat|groovy)\b/.test(low)) {
    return 'offbeat_tribal_rolling';
  }
  return 'offbeat_tribal';
}