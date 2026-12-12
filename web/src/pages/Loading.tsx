import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import checkIcon from '../assets/icon-check-light.svg';
import { Button } from '../components/Button';
import { ErrorCard } from '../components/ErrorCard';
import { Waveform } from '../components/Waveform';
import { heroAi } from '../data/hero';
import { api } from '../lib/api';
import { AppError } from '../lib/errors';
import { useSession } from '../lib/session';
import type { StageName } from '../lib/types';
import { useJob } from '../lib/useJob';

const steps: { name: StageName; title: string; detail: (model: string) => string }[] = [
  { name: 'listening', title: 'Listening to your sample', detail: () => 'Loading and resampling' },
  {
    name: 'fingerprint',
    title: 'Capturing your voice fingerprint',
    detail: () => 'Speaker encoder',
  },
  {
    name: 'writing',
    title: 'Writing new speech',
    detail: (model) => `${model} · generating mel-spectrogram`,
  },
  { name: 'sound', title: 'Turning it into sound', detail: () => 'Vocoder' },
];

const iconBase = 'flex h-32 w-32 shrink-0 items-center justify-center rounded-full';

function StepIcon({ state }: { state: 'done' | 'active' | 'waiting' }) {
  if (state === 'done') {
    return (
      <span className={`${iconBase} bg-action-primary`}>
        <img src={checkIcon} alt="Done" />
      </span>
    );
  }
  if (state === 'active') {
    return (
      <span className={`${iconBase} border border-accent bg-muted`}>
        <span className="h-12 w-12 animate-pulse rounded-full bg-action-primary" />
      </span>
    );
  }
  return <span className={`${iconBase} border bg-page`} />;
}

export default function Loading() {
  const { jobId = '' } = useParams();
  const { job, error, retry } = useJob(jobId);
  const { voice, runs, modelLabel } = useSession();
  const [cancelling, setCancelling] = useState(false);
  const navigate = useNavigate();
  const text = runs.find((r) => r.jobId === jobId)?.text;

  useEffect(() => {
    if (job?.status === 'done') navigate(`/result/${jobId}`, { replace: true });
    if (job?.status === 'cancelled') navigate('/#try', { replace: true });
  }, [job?.status, jobId, navigate]);

  const failure =
    error ?? (job?.error && new AppError(job.error.code, job.error.message, job.error.action));
  if (failure) {
    return (
      <main className="mx-auto w-full max-w-focus">
        <h1 className="sr-only">Generation stopped</h1>
        <ErrorCard
          error={failure}
          onAction={() => (failure.code === 'offline' ? retry() : navigate('/#try'))}
        />
      </main>
    );
  }

  const cancel = async () => {
    setCancelling(true);
    await api.cancel(jobId).catch(() => {}); // Leave the page even if the server is gone.
    navigate('/#try', { replace: true });
  };

  return (
    <main className="mx-auto flex w-full max-w-focus flex-col items-center gap-32">
      <div className="flex flex-col gap-12 text-center">
        <h1 className="type-heading-1">Teaching it to sound like you…</h1>
        <p className="type-body text-secondary" role="status">
          {job?.status === 'queued'
            ? 'Waiting for our turn on the GPU.'
            : 'Not real-time — the model is doing real work.'}
        </p>
      </div>

      <div className="flex w-full flex-col items-center gap-32 rounded-xl bg-inverse p-24 text-on-dark shadow-lg tablet:p-40">
        {text && <p className="type-quote line-clamp-3 text-center">“{text}”</p>}
        <div
          role="progressbar"
          aria-label="Generating audio"
          aria-valuenow={Math.round((job?.progress ?? 0) * 100)}
          className="w-full"
        >
          <Waveform
            source={voice?.peaks ?? heroAi}
            color="wave-ai"
            size="large"
            progress={job?.progress ?? 0}
          />
        </div>
        <p className="type-body-sm text-secondary-on-dark">Fills up as your audio is made</p>
      </div>

      <ol className="w-full divide-y rounded-lg border bg-surface px-24 py-12 shadow-sm tablet:px-32">
        {steps.map((step) => {
          const timing = job?.stages.find((s) => s.name === step.name);
          const state = !timing ? 'waiting' : job?.stage === step.name ? 'active' : 'done';
          return (
            <li key={step.name} className="flex items-center gap-16 py-16">
              <StepIcon state={state} />
              <div className={`flex flex-1 flex-col gap-4 ${timing ? '' : 'text-secondary'}`}>
                <p className="type-label">{step.title}</p>
                <p className="type-body-sm text-secondary">
                  {step.detail(job ? modelLabel(job.model) : 'Model')}
                </p>
              </div>
              <span
                className={`type-body-sm tabular-nums ${state === 'active' ? 'text-accent' : 'text-secondary'}`}
              >
                {timing ? `${timing.seconds.toFixed(1)} s${state === 'active' ? '…' : ''}` : '—'}
              </span>
            </li>
          );
        })}
      </ol>

      <Button variant="quiet" label="Cancel" loading={cancelling} onClick={cancel} />
    </main>
  );
}
