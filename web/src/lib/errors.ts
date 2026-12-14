export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public action: string,
  ) {
    super(message);
  }
}

// The API sends code, message and action. Titles live here, as in Figma "2. States".
const titles: Record<string, string> = {
  too_noisy: 'Too much background noise',
  too_short: 'That was a bit short',
  too_long: 'That was a bit long',
  bad_file: 'We can’t open this file',
  empty_text: 'Nothing to say yet',
  text_too_long: 'Text is too long',
  busy: 'Our model is busy',
  voice_expired: 'We no longer have your voice',
  job_not_found: 'This result is gone',
  generation_failed: 'That didn’t work',
  not_reading: 'That didn’t sound like the passage',
  rate_limited: 'Too many requests',
  mic_blocked: 'We can’t reach your mic',
  offline: 'We can’t reach echo',
};

export const errorTitle = (code: string) => titles[code] ?? 'Something went wrong';

export const unknownError = () =>
  new AppError('unknown', 'Please try that once more.', 'Try again');

export const offlineError = () =>
  new AppError('offline', 'The server isn’t answering. Check that it’s running.', 'Try again');

export const toAppError = (e: unknown) => (e instanceof AppError ? e : unknownError());
