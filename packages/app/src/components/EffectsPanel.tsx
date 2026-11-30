export function EffectsPanel() {
  return (
    <div className="effects">
      <header className="effects__header">
        <strong>Effects</strong>
        <span className="muted">Named style · intensity · A/B</span>
      </header>
      <label className="effects__row">
        <span>Style</span>
        <select defaultValue="warm_room">
          <option value="warm_room">Warm room</option>
          <option value="club_tight">Club tight</option>
          <option value="tape_glow">Tape glow</option>
        </select>
      </label>
      <label className="effects__row">
        <span>Intensity</span>
        <input type="range" min={0} max={100} defaultValue={45} />
      </label>
      <div className="effects__row">
        <button type="button" className="chip chip--active">
          A
        </button>
        <button type="button" className="chip chip--ghost">
          B
        </button>
      </div>
      <div className="effects__macros muted">
        <span>Macro 1: Drive</span>
        <span>Macro 2: Width</span>
        <span>Macro 3: Air</span>
        <span>Macro 4: Glue</span>
      </div>
      <button type="button" className="btn btn--ghost btn--sm">
        Add effect chain…
      </button>
    </div>
  );
}