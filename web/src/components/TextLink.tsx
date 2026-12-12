import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

// The ::after makes the area you can tap taller without moving anything.
const base =
  "relative after:absolute after:inset-x-0 after:-inset-y-8 after:content-[''] [&_span]:[color:inherit] w-fit rounded-sm text-left text-link underline underline-offset-4 hover:underline-offset-2 hover:text-primary disabled:cursor-not-allowed disabled:opacity-locked";

interface TextLinkProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  /** Goes to a page. Without it, this is a button that looks like a link. */
  to?: string;
  /** Goes to another site or file. */
  href?: string;
  /** Sits inside a sentence and takes its text size. */
  inline?: boolean;
}

export function TextLink({ children, to, href, inline = false, ...rest }: TextLinkProps) {
  const style = `${base} ${inline ? 'whitespace-nowrap font-semibold' : 'type-label-sm'}`;
  if (href) {
    return (
      <a href={href} className={style}>
        {children}
      </a>
    );
  }
  return to ? (
    <Link to={to} className={style}>
      {children}
    </Link>
  ) : (
    <button type="button" {...rest} className={style}>
      {children}
    </button>
  );
}
