import type { Clip } from '@reeldemo/core';

const ROW_H = 14;

export function PianoRoll({ clip }: { clip: Clip | null }) {
  if (!clip) {
    return (
      <div>
        <p className="muted">Open a clip from the timeline to edit notes.</p>
      </div>
    );
  }

  const minPitch = 24;
  const maxPitch = 72;
  const rows = maxPitch - minPitch + 1;
  const endBeat = Math.max(
    clip.lengthBeats,
    ...clip.notes.map((n) => n.startBeat + n.durationBeats),
  );

  return (
    <div className="piano-roll">
      <header className="piano-roll__header">
        <strong>{clip.name}</strong>
        <span className="muted">Piano roll</span>
      </header>
      <div className="piano-roll__grid" style={{ height: rows * ROW_H }}>
        {clip.notes.map((note) => (
          <div
            key={note.id}
            className="piano-roll__note"
            style={{
              left: `${(note.startBeat / endBeat) * 100}%`,
              width: `${(note.durationBeats / endBeat) * 100}%`,
              bottom: (note.pitch - minPitch) * ROW_H,
              opacity: note.velocity / 127,
            }}
            title={`pitch ${note.pitch}`}
          />
        ))}
      </div>
    </div>
  );
}