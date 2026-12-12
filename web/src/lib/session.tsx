import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { AppError } from './errors';
import type { ModelInfo, NoiseLevel } from './types';

export interface Voice {
  id: string;
  seconds: number;
  /** Kept in this tab so it can be sent again after the server deletes its copy. */
  audio: Blob;
  /** Object URL of `audio`, for playback. */
  url: string;
  peaks: Float32Array;
}

export interface Run {
  jobId: string;
  text: string;
}

interface Session {
  voice: Voice | null;
  setVoice: (voice: Voice | null) => void;
  text: string;
  setText: (text: string) => void;
  models: ModelInfo[];
  model: string;
  setModel: (id: string) => void;
  modelLabel: (id: string) => string;
  loadModels: () => void;
  runs: Run[];
  /** Queue a job for the current voice and remember its text. Returns the job id. */
  generate: (text: string, model: string, noise?: NoiseLevel) => Promise<string>;
}

const voiceGone = () =>
  new AppError('voice_expired', 'Record your voice again to continue.', 'Record again');

const Context = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [voice, setVoice] = useState<Voice | null>(null);
  const [text, setText] = useState('');
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [model, setModel] = useState('');
  const [runs, setRuns] = useState<Run[]>([]);
  const [modelLoads, setModelLoads] = useState(0);

  useEffect(() => {
    let current = true;
    api
      .models()
      .then((list) => {
        if (!current) return;
        setModels(list);
        setModel((m) => m || (list.find((x) => x.is_default) ?? list[0])?.id || '');
      })
      .catch(() => {}); // Home retries after enrolling and shows the offline error there.
    return () => {
      current = false;
    };
  }, [modelLoads]);

  const url = voice?.url;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  const value = useMemo<Session>(
    () => ({
      voice,
      setVoice,
      text,
      setText,
      models,
      model,
      setModel,
      modelLabel: (id) => models.find((m) => m.id === id)?.label ?? id,
      loadModels: () => setModelLoads((n) => n + 1),
      runs,
      generate: async (runText, runModel, noise = 0) => {
        if (!voice) throw voiceGone();
        const send = (voice_id: string) =>
          api.generate({ voice_id, text: runText, model: runModel, add_noise: noise });
        const { job_id } = await send(voice.id).catch(async (e) => {
          if (!(e instanceof AppError) || e.code !== 'voice_expired') throw e;
          const again = await api.enroll(voice.audio, 'recording');
          setVoice((v) => (v === voice ? { ...voice, id: again.voice_id } : v));
          return send(again.voice_id);
        });
        setRuns((r) => [...r, { jobId: job_id, text: runText }]);
        return job_id;
      },
    }),
    [voice, text, models, model, runs],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const session = useContext(Context);
  if (!session) throw new Error('useSession must be used inside SessionProvider');
  return session;
}
