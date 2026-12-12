import type { ReactNode } from 'react';
import { Morph } from './Morph';
import check from '../assets/icon-check-light.svg';

export const Stepper = ({ children }: { children: ReactNode }) => (
  <ol className="flex w-full flex-col">{children}</ol>
);

interface StepperStepProps {
  number: number;
  status: 'done' | 'active' | 'upcoming';
  title: string;
  /** Upcoming: the icon in the bubble and the line under the title. */
  icon?: string;
  hint?: string;
  /** Done: one line about the result, with its action link. */
  summary?: ReactNode;
  /** Active: sits across from the heading. */
  aside?: ReactNode;
  last?: boolean;
  /** Active: the panel content. */
  children?: ReactNode;
}

export function StepperStep({
  number,
  status,
  title,
  icon,
  hint,
  summary,
  aside,
  last = false,
  children,
}: StepperStepProps) {
  const active = status === 'active';
  const done = status === 'done';
  return (
    <li
      aria-current={active ? 'step' : undefined}
      className={`flex gap-x-16 ${active ? 'flex-col tablet:flex-row' : ''}`}
    >
      <div className="flex w-circle shrink-0 flex-col items-center">
        {/* One circle for every state, so it grows and changes colour. */}
        <span
          className={`type-label-sm flex shrink-0 items-center justify-center rounded-full border transition-all duration-slow ${
            active
              ? 'h-circle w-circle border-transparent bg-action-strong text-on-dark'
              : done
                ? 'h-bubble w-bubble border-transparent bg-action-primary'
                : 'h-bubble w-bubble bg-page text-secondary'
          }`}
        >
          {done ? (
            <img src={check} alt="Done" className="animate-pop" />
          ) : icon && !active ? (
            <img src={icon} alt="" />
          ) : (
            number
          )}
        </span>
        {!last && (
          <span
            className={`flex-1 border-l-2 ${done ? 'animate-line origin-top border-accent' : ''} ${active ? 'hidden tablet:block' : ''}`}
          />
        )}
        {/* On phones the panel sits under the bubble, so the line runs above and below it. */}
        {active && <span className="h-12 border-l-2 tablet:hidden" />}
      </div>
      <div className={`min-w-0 flex-1 ${last ? '' : active ? 'tablet:pb-32' : 'pb-32'}`}>
        {/* The same box in every state: a plain row that opens into the green panel. */}
        <Morph
          watch={status}
          data-step-box
          className={`flex scroll-mt-64 flex-col rounded-lg tablet:scroll-mt-24 ${active ? 'gap-8 bg-muted p-16 tablet:p-32' : 'gap-4 pt-4'}`}
        >
          {active ? (
            <>
              <div className="flex items-center justify-between gap-16">
                <h2 data-step-heading tabIndex={-1} className="type-heading-3 outline-none">
                  {title}
                </h2>
                {aside}
              </div>
              {children}
            </>
          ) : (
            <>
              <h2 className={`type-label ${done ? '' : 'text-secondary'}`}>{title}</h2>
              {done ? (
                <div className="type-body-sm flex flex-wrap items-center gap-x-12 gap-y-8 text-secondary">
                  {summary}
                </div>
              ) : (
                <p className="type-body-sm text-secondary">{hint}</p>
              )}
            </>
          )}
        </Morph>
      </div>
      {active && !last && (
        <div aria-hidden className="flex w-circle justify-center tablet:hidden">
          <span className="h-32 border-l-2" />
        </div>
      )}
    </li>
  );
}
