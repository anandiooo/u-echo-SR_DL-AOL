import { useEffect, useState } from 'react';
import { api } from './api';
import { toAppError, type AppError } from './errors';
import type { Job } from './types';

const POLL_MS = 1000;
const MAX_FAILURES = 3;

/** Polls a job every second until it finishes. Unmounting stops the polling. */
export function useJob(id: string) {
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    setError(null);
    setJob(null);
    const poll = async () => {
      try {
        const next = await api.job(id, controller.signal);
        if (controller.signal.aborted) return;
        failures = 0;
        setJob(next);
        if (next.status !== 'queued' && next.status !== 'running') return;
      } catch (e) {
        if (controller.signal.aborted) return;
        const err = toAppError(e);
        if (err.code !== 'offline' || ++failures >= MAX_FAILURES) {
          setError(err);
          return;
        }
      }
      timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, attempt]);

  return { job, error, retry: () => setAttempt((n) => n + 1) };
}
