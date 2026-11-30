export function AboutDialog({
  open,
  onClose,
  showMinimaxCredit,
}: {
  open: boolean;
  onClose: () => void;
  showMinimaxCredit: boolean;
}) {
  if (!open) return null;

  return (
    <div className="about-dialog" role="dialog" aria-labelledby="about-title">
      <div className="about-dialog__panel">
        <h2 id="about-title">About Reeldemo</h2>
        <p className="muted">AI-first DAW (MIT). Symbolic MIDI generation with reviewable AI Diff.</p>
        {showMinimaxCredit ? (
          <p className="about-dialog__credit">Built with MiniMax M3.1-Flash</p>
        ) : null}
        <button type="button" className="btn btn--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}