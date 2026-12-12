import type { KeyboardEvent } from 'react';

interface SegmentedControlProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** For dark blocks. Arrow keys move between options. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const selected = options.findIndex((o) => o.value === value);
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (selected + step + options.length) % options.length;
    onChange(options[next].value);
    (e.currentTarget.children[next] as HTMLElement).focus();
  };
  return (
    <div
      role="group"
      aria-label={label}
      onKeyDown={move}
      className="relative isolate grid w-fit auto-cols-fr grid-flow-col gap-4 rounded-full bg-wave-pending p-4"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={`type-label-sm flex items-center justify-center rounded-full px-16 py-8 text-center ${
            o.value === value ? 'text-primary' : 'text-on-dark'
          }`}
        >
          {/* Onest sits about 1px high at this size, as in Button. */}
          <span className="button-label-small">{o.label}</span>
        </button>
      ))}
      {/* The highlight slides to the chosen option. Last, so children[i] is still option i. */}
      <span
        aria-hidden
        className="absolute bottom-4 left-4 top-4 -z-10 rounded-full bg-wave-ai transition-transform duration-base"
        style={{
          width: `calc((100% - var(--space-8) - ${options.length - 1} * var(--space-4)) / ${options.length})`,
          transform: `translateX(calc(${selected} * (100% + var(--space-4))))`,
        }}
      />
    </div>
  );
}
