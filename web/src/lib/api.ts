import { AppError, offlineError, unknownError } from './errors';
import type { Enrollment, Job, ModelInfo, NoiseLevel, Rating } from './types';

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');

/** VITE_API_URL is a full address in development and just /api behind nginx. */
export function socketUrl(path: string) {
  const url = new URL(BASE + path, window.location.href);
  url.protocol = url.protocol.replace('http', 'ws');
  return url.href;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, init);
  } catch (e) {
    if (init?.signal?.aborted) throw e;
    throw offlineError();
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const error = body?.error;
    throw error ? new AppError(error.code, error.message, error.action) : unknownError();
  }
  return body as T;
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
  enroll(audio: Blob, filename: string) {
    const form = new FormData();
    form.append('audio', audio, filename);
    return request<Enrollment>('/enroll', { method: 'POST', body: form });
  },
  generate: (input: { voice_id: string; text: string; model: string; add_noise?: NoiseLevel }) =>
    request<{ job_id: string }>('/generate', json(input)),
  job: (id: string, signal?: AbortSignal) =>
    request<Job>(`/jobs/${encodeURIComponent(id)}`, { signal }),
  cancel: (id: string) =>
    request<{ ok: true }>(`/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  rate: (id: string, rating: Rating) =>
    request<{ ok: true }>(`/jobs/${encodeURIComponent(id)}/rating`, json({ rating })),
  models: () => request<ModelInfo[]>('/models'),
  fileUrl: (path: string) => BASE + path,
};
