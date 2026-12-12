interface ChoiceChipProps {
  label: string;
  /** Set for choices that stay selected, such as a rating. */
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/** A small button. The outline sets it apart from a plain <Chip>, which is never clickable. */
export function ChoiceChip({ label, pressed, disabled, onClick }: ChoiceChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`type-chip rounded-full border px-12 py-4 disabled:cursor-not-allowed disabled:opacity-locked ${
        pressed
          ? 'border-ink bg-action-strong text-on-dark'
          : 'border-ink bg-surface text-primary hover:bg-page'
      }`}
    >
      {label}
    </button>
  );
}
