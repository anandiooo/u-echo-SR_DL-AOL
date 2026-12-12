import type { ReactNode } from 'react';

interface DisclosureProps {
  title: string;
  /** Says what is inside, so people can decide without opening it. */
  note: string;
  children: ReactNode;
}

/** A card that hides details until someone asks for them. */
export const Disclosure = ({ title, note, children }: DisclosureProps) => (
  <details className="group min-w-0 rounded-lg border bg-surface shadow-sm">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-24 rounded-lg p-24 [&::-webkit-details-marker]:hidden">
      <span className="flex flex-col gap-4">
        <span className="type-label">{title}</span>
        <span className="type-body-sm text-secondary">{note}</span>
      </span>
      <span
        aria-hidden
        className="type-label text-accent transition-transform duration-base group-open:rotate-180"
      >
        ↓
      </span>
    </summary>
    <div className="animate-fade flex flex-col gap-24 px-24 pb-24">{children}</div>
  </details>
);
