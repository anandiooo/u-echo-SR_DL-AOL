import { useEffect, useState } from 'react';
import { api } from './api';
import { AppError, toAppError } from './errors';
import type { Job } from './types';

const POLL_MS = 1000;
const MAX_FAILURES = 3;

interface State {
  id: string;
  job: Job | null;
  error: AppError | null;
}

/** Polls a job every second until it finishes. Unmounting or changing the id stops the polling. */
export function useJob(id: string | undefined) {
  const [state, setState] = useState<State | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    setState(null);
    const poll = async () => {
      try {
        const job = await api.job(id, controller.signal);
        if (controller.signal.aborted) return;
        failures = 0;
        const e = job.error;
        setState({ id, job, error: e ? new AppError(e.code, e.message, e.action) : null });
        if (job.status !== 'queued' && job.status !== 'running') return;
      } catch (e) {
        if (controller.signal.aborted) return;
        const error = toAppError(e);
        if (error.code !== 'offline' || ++failures >= MAX_FAILURES) {
          setState({ id, job: null, error });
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

  // Never show the previous job's state under a new id.
  const current = state?.id === id ? state : null;
  return {
    job: current?.job ?? null,
    error: current?.error ?? null,
    retry: () => setAttempt((n) => n + 1),
  };
}
