import { useId, useState, type KeyboardEvent } from 'react';
import check from '../assets/icon-check-success.svg';

interface SelectProps {
  /** Shown before the chosen value, as in "Model: Qwen3-TTS". */
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** Dropdown. Focus stays on the button; arrow keys move through the open list. */
export function Select({ label, options, value, onChange, disabled }: SelectProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = options.findIndex((o) => o.value === value);

  const show = () => {
    setActive(Math.max(0, selected));
    setOpen(true);
  };
  const hide = () => {
    if (open) setOpen(false);
  };
  const choose = (index: number) => {
    onChange(options[index].value);
    setOpen(false);
  };

  const keyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return hide();
    const last = options.length - 1;
    const next = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    }[e.key];
    if (next !== undefined) {
      e.preventDefault();
      if (open) setActive(next);
      else show();
    } else if (open && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      choose(active);
    }
  };

  return (
    <div className="relative min-w-0 max-w-full">
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? hide() : show())}
        onKeyDown={keyDown}
        onBlur={hide}
        className={`type-label-sm flex max-w-full items-center gap-8 rounded-full border bg-surface px-16 py-12 text-left hover:border-ink disabled:cursor-not-allowed disabled:opacity-locked ${open ? 'border-ink' : ''}`}
      >
        <span className="min-w-0 truncate">
          <span className="text-secondary">{label}: </span>
          {options[selected]?.label}
        </span>
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={`h-icon-inline w-icon-inline shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          // Keep focus on the button, so a click on an option isn't lost to its blur.
          onMouseDown={(e) => e.preventDefault()}
          className="animate-drop absolute left-0 top-full z-10 mt-8 flex w-max min-w-full max-w-full flex-col gap-4 rounded-md border bg-surface p-8 shadow-lg tablet:max-w-none"
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === selected}
              onClick={() => choose(i)}
              onMouseMove={() => setActive(i)}
              className={`type-label-sm flex cursor-pointer items-center justify-between gap-16 rounded-sm p-12 ${i === active ? 'bg-muted' : ''}`}
            >
              {o.label}
              <img src={check} alt="" className={`shrink-0 ${i === selected ? '' : 'invisible'}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
