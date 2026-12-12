import type { ReactNode } from 'react';

const variants = {
  neutral: 'bg-border text-primary',
  accent: 'bg-muted text-primary',
  success: 'bg-status-success-bg text-status-success-text',
  error: 'bg-status-error-bg text-status-error-text',
};

interface ChipProps {
  children: ReactNode;
  variant?: keyof typeof variants;
  icon?: string;
}

/** Status or tag only, never clickable. */
export function Chip({ children, variant = 'neutral', icon }: ChipProps) {
  return (
    <span
      className={`type-chip inline-flex w-fit shrink-0 items-center whitespace-nowrap gap-8 rounded-full px-12 ${icon ? 'py-8' : 'py-4'} ${variants[variant]}`}
    >
      {icon && <img src={icon} alt="" />}
      {children}
    </span>
  );
}
