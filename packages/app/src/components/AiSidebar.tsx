export function AiSidebar({
  open,
  onClose,
  engineLabel,
  showMinimaxCredit,
  jobMessage,
}: {
  open: boolean;
  onClose: () => void;
  engineLabel?: string;
  showMinimaxCredit?: boolean;
  jobMessage?: string;
}) {
  if (!open) return null;

  return (
    <aside className="ai-sidebar" aria-label="AI assistant">
      <header className="ai-sidebar__header">
        <strong>AI assistant</strong>
        <button type="button" className="chip chip--ghost" onClick={onClose}>
          Collapse
        </button>
      </header>
      <div className="ai-sidebar__thread">
        <div className="ai-sidebar__msg">
          <span className="muted">You</span>
          <p>dark groove, 2 minutes, variant v1</p>
        </div>
        <div className="ai-sidebar__msg">
          <span className="muted">AI</span>
          <p>
            {jobMessage ??
              'Symbolic sketch → AI Diff. Accept all, per-item review, or discard.'}
          </p>
        </div>
      </div>
      <p className="muted ai-sidebar__engine">Engine: {engineLabel ?? 'configured at runtime'}</p>
      {showMinimaxCredit ? <p className="ai-credit">Built with MiniMax M3.1-Flash</p> : null}
    </aside>
  );
}