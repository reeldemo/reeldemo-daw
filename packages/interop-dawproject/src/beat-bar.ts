import { beatsPerBar, type TimeSignature } from '@reeldemo/core';

import type { InteropTimeSignatureEvent } from '@reeldemo/interop-core';

function timeSignatureAtBar(
  events: InteropTimeSignatureEvent[],
  bar: number,
): TimeSignature {
  let ts: TimeSignature = { numerator: 4, denominator: 4 };
  for (const ev of [...events].sort((a, b) => a.positionBar - b.positionBar)) {
    if (ev.positionBar > bar) break;
    ts = { numerator: ev.numerator, denominator: ev.denominator };
  }
  return ts;
}

/** Beat index at the start of bar `targetBar` using the interop time-signature map. */
export function beatAtBarFromInterop(
  events: InteropTimeSignatureEvent[],
  targetBar: number,
): number {
  let beat = 0;
  for (let bar = 0; bar < targetBar; bar++) {
    beat += beatsPerBar(timeSignatureAtBar(events, bar));
  }
  return beat;
}

/** Bar index containing `beat` (0-based) using the interop time-signature map built so far. */
export function barAtBeatFromInterop(
  events: InteropTimeSignatureEvent[],
  beat: number,
): number {
  let cursorBeat = 0;
  let bar = 0;
  while (cursorBeat < beat) {
    const barLen = beatsPerBar(timeSignatureAtBar(events, bar));
    const nextBarStart = cursorBeat + barLen;
    if (beat < nextBarStart) return bar;
    cursorBeat = nextBarStart;
    bar += 1;
  }
  return bar;
}