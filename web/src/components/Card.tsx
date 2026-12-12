import type { ReactNode } from 'react';

const tints = {
  surface: 'border bg-surface shadow-sm',
  muted: 'bg-muted',
  highlight: 'bg-highlight',
};

interface CardProps {
  overline?: string;
  title?: ReactNode;
  body?: ReactNode;
  tint?: keyof typeof tints;
  /** Figma uses 32 on step, error and how-it-works cards. */
  roomy?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Card({
  overline,
  title,
  body,
  tint = 'surface',
  roomy = false,
  className = '',
  children,
}: CardProps) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-12 rounded-lg ${roomy ? 'p-24 tablet:p-32' : 'p-24'} ${tints[tint]} ${className}`}
    >
      {overline && (
        <p className={`type-label-sm ${tint === 'surface' ? 'text-accent' : 'text-primary'}`}>
          {overline}
        </p>
      )}
      {title && <h3 className="type-heading-3">{title}</h3>}
      {body && <p className="type-body text-secondary">{body}</p>}
      {children}
    </div>
  );
}
