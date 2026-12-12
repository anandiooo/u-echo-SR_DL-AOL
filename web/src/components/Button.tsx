import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

type Variant = 'primary' | 'strong' | 'secondary' | 'quiet';

const base =
  'type-label inline-flex items-center justify-center gap-8 whitespace-nowrap rounded-full px-24 py-12 transition-colors';

const variants: Record<Variant, string> = {
  primary: 'bg-action-primary text-on-primary hover:bg-action-primary-pressed',
  strong: 'bg-action-strong text-on-dark hover:bg-wave-pending',
  secondary: 'border-strong border-ink text-primary hover:bg-surface',
  quiet: 'border-strong text-primary hover:bg-surface',
};

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string;
  variant?: Variant;
  loading?: boolean;
}

export function Button({
  label,
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${base} ${variants[variant]} disabled:cursor-not-allowed disabled:opacity-locked ${className}`}
    >
      {loading && (
        <span
          aria-hidden
          className="h-icon-sm w-icon-sm animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {label}
    </button>
  );
}

interface ButtonLinkProps {
  label: ReactNode;
  to: string;
  variant?: Variant;
  /** Plain anchor for files served by the API. */
  download?: boolean;
}

export function ButtonLink({ label, to, variant = 'primary', download }: ButtonLinkProps) {
  const className = `${base} ${variants[variant]}`;
  return download ? (
    <a href={to} download className={className}>
      {label}
    </a>
  ) : (
    <Link to={to} className={className}>
      {label}
    </Link>
  );
}
