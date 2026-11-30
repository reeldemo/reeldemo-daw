export function OnboardingBanner({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="onboarding" role="region" aria-label="Onboarding">
      <div>
        <strong>First song in under 5 minutes</strong>
        <p className="muted">
          Use the Prompt Bar, pick a variant and length, then climb the Mode Ladder when you are
          ready.
        </p>
      </div>
      <button type="button" className="chip chip--ghost" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}