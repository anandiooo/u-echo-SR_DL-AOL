interface ProgressBarProps {
  /** 0–1 */
  value: number;
  /** Text alternative. Leave out when nearby text already says it. */
  label?: string;
  thin?: boolean;
  error?: boolean;
}

export function ProgressBar({ value, label, thin = false, error = false }: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      {...(label
        ? { role: 'progressbar', 'aria-label': label, 'aria-valuenow': percent }
        : { 'aria-hidden': true })}
      className={`w-full overflow-hidden rounded-full bg-border ${thin ? 'h-4' : 'h-progress'}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-slow ${error ? 'bg-status-recording' : 'bg-action-primary'}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
