import type { ReactNode, Ref } from 'react';
import { ProgressBar } from './ProgressBar';

interface TextAreaProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  limit: number;
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
  /** Sits next to the counter. */
  children?: ReactNode;
}

export function TextArea({
  id,
  label,
  value,
  onChange,
  limit,
  placeholder,
  error = false,
  disabled,
  ref,
  children,
}: TextAreaProps) {
  const length = value.trim().length;
  const over = length > limit;
  return (
    <div className="flex w-full flex-col gap-8">
      <textarea
        ref={ref}
        id={id}
        aria-label={label}
        aria-describedby={`${id}-count`}
        aria-invalid={error || over}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`type-body-lg block min-h-textarea w-full resize-y rounded-md border bg-page p-16 placeholder:text-secondary disabled:cursor-not-allowed disabled:opacity-locked ${
          error || over ? 'border-danger' : ''
        }`}
      />
      <ProgressBar thin value={length / limit} error={over} />
      <div className="flex flex-wrap items-center gap-x-16 gap-y-12 pt-8">
        <p
          id={`${id}-count`}
          className={`type-body-sm ${over ? 'text-status-error-text' : 'text-secondary'}`}
        >
          {length} / {limit}
          <span className="sr-only"> characters</span>
        </p>
        {children}
      </div>
    </div>
  );
}
