import icon from '../assets/icon-error.svg';
import type { AppError } from '../lib/errors';
import { errorTitle } from '../lib/errors';
import { Button } from './Button';

interface ErrorCardProps {
  error: AppError;
  onAction: () => void;
  /** A second way out, next to the action of the error. */
  other?: { label: string; onClick: () => void };
  /** Inside another card: no border or shadow of its own. */
  inset?: boolean;
}

export function ErrorCard({ error, onAction, other, inset = false }: ErrorCardProps) {
  return (
    <div
      role="alert"
      className={`animate-shake flex flex-col items-start gap-24 rounded-lg ${
        inset ? 'bg-page p-24' : 'border bg-surface p-32 shadow-sm'
      }`}
    >
      <span className="flex h-40 w-40 items-center justify-center rounded-full bg-status-error-bg">
        <img src={icon} alt="" />
      </span>
      <div className="flex flex-col gap-4">
        <h3 className="type-heading-3">{errorTitle(error.code)}</h3>
        <p className="type-body text-secondary">{error.message}</p>
      </div>
      <div className="flex flex-wrap gap-12">
        <Button variant="strong" label={error.action} onClick={onAction} />
        {other && <Button variant="secondary" {...other} />}
      </div>
    </div>
  );
}
