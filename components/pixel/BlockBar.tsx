export function BlockBar({
  value,
  label,
  blocks = 20,
}: {
  value: number;
  label: string;
  blocks?: number;
}) {
  const percent = Number.isFinite(value) ? Math.max(0, Math.min(100, Math.floor(value))) : 0;
  const count = Number.isFinite(blocks) ? Math.max(1, Math.floor(blocks)) : 20;
  const filled = Math.floor((percent / 100) * count);

  return (
    <div className="block-bar" role="progressbar" aria-label={label} aria-valuenow={percent}>
      <span aria-hidden className="block-bar-label">
        <span>{label}</span>
        <span>{percent}%</span>
      </span>
      <span
        aria-hidden
        className="block-bar-track"
        data-complete={percent === 100}
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: count }, (_, i) => (
          <span key={i} data-filled={i < filled} />
        ))}
      </span>
    </div>
  );
}
