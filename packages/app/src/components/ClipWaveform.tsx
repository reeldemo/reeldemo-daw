export function ClipWaveform({ peaks }: { peaks: number[] }) {
  if (peaks.length === 0) return null;
  const path = peaks
    .map((p, i) => {
      const x = (i / Math.max(1, peaks.length - 1)) * 100;
      const y = 50 - p * 45;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');
  const mirror = peaks
    .map((p, i) => {
      const x = (i / Math.max(1, peaks.length - 1)) * 100;
      const y = 50 + p * 45;
      return `L${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');
  return (
    <svg className="timeline__waveform" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <path d={`${path} ${mirror} Z`} fill="currentColor" opacity={0.35} />
    </svg>
  );
}