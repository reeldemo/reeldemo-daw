import type { ActivityEntry } from '@reeldemo/commands';

export function ActivityLane({
  entries,
  onUndo,
}: {
  entries: ActivityEntry[];
  onUndo: () => void;
}) {
  return (
    <footer className="activity-lane" aria-label="Agent Activity Lane">
      <span className="activity-lane__label">ACTIVITY</span>
      <div className="activity-lane__feed">
        {entries.length === 0 ? (
          <span className="muted">No activity yet</span>
        ) : (
          entries
            .slice()
            .reverse()
            .slice(0, 8)
            .map((entry) => (
              <div key={entry.id} className="activity-lane__item">
                <span className={`activity-lane__actor activity-lane__actor--${entry.actor.kind}`}>
                  {entry.actor.displayName}
                </span>
                <span className="activity-lane__summary">{entry.summary}</span>
                <span className="activity-lane__time">{formatTime(entry.at)}</span>
                <button type="button" className="activity-lane__link" onClick={onUndo}>
                  Undo
                </button>
              </div>
            ))
        )}
      </div>
    </footer>
  );
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}