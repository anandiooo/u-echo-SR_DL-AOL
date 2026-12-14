export interface Enrollment {
  voice_id: string;
  duration_s: number;
  quality: { ok: boolean; reason?: string };
}

export interface ModelInfo {
  id: string;
  label: string;
  checkpoint: string | null;
  is_default: boolean;
}

export type StageName = 'listening' | 'fingerprint' | 'writing' | 'sound';
export type NoiseLevel = 0 | 10 | 20;
export type Rating = 1 | 2 | 3;

export interface Job {
  status: 'queued' | 'running' | 'done' | 'error' | 'cancelled';
  model: string;
  add_noise: NoiseLevel;
  /** True while the placeholder model is plugged in. */
  is_stub: boolean;
  stage: StageName | null;
  /** Finished stages, then the running one with its time so far. */
  stages: { name: StageName; seconds: number }[];
  progress: number;
  audio_url?: string | null;
  metrics?: {
    secs: number | null;
    /** In dB. Measured per voice, model and noise level, not per sentence. */
    mcd: number | null;
    rtf: number | null;
    seconds_total: number;
  } | null;
  error?: { code: string; message: string; action: string } | null;
}

/** How the speech recognition went during one recording, measured by the server. */
export interface TranscriptSummary {
  model: string;
  audio_s: number;
  words: number;
  updates: number;
  latency_median_s: number | null;
  latency_p95_s: number | null;
  rtf: number | null;
}

export type TranscriptMessage =
  | { type: 'ready' }
  | {
      type: 'partial' | 'final';
      /** Settled words of the current sentence. All of them when final. */
      stable: string;
      /** Newer words, which may still change. */
      tentative: string;
      /** How long the oldest new sound waited. null when nothing new was heard. */
      latency_s: number | null;
    }
  | ({ type: 'done' } & TranscriptSummary)
  | { type: 'error'; error: { code: string; message: string; action: string } };
