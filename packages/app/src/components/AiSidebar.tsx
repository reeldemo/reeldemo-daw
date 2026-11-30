export function AiSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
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
          <p>Built-in stub composer — lands as editable drums + bass clips on the timeline.</p>
        </div>
      </div>
      <p className="muted ai-sidebar__engine">Engine: built-in offline (Python pipeline later)</p>
    </aside>
  );
}