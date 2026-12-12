import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, ButtonLink } from '../components/Button';
import { Chip } from '../components/Chip';
import { ErrorCard } from '../components/ErrorCard';
import { PlayButton } from '../components/PlayButton';
import { Waveform } from '../components/Waveform';
import { api } from '../lib/api';
import { readPeaks } from '../lib/audio';
import { toAppError, type AppError } from '../lib/errors';
import { useSession } from '../lib/session';
import type { Job, NoiseLevel, Rating } from '../lib/types';
import { useJob } from '../lib/useJob';
import { usePlayer } from '../lib/usePlayer';

const number = (value: number | null | undefined, digits = 2) =>
  value == null ? '—' : value.toFixed(digits);

function NerdPanel({ job, jobId }: { job: Job; jobId: string }) {
  const { runs, models, modelLabel, voice, generate } = useSession();
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const run = runs.find((r) => r.jobId === jobId);
  const model = models.find((m) => m.id === job.model);

  const rerun = async (modelId: string, noise: NoiseLevel) => {
    if (!run) return;
    setBusy(true);
    setError(null);
    try {
      navigate(`/loading/${await generate(run.text, modelId, noise)}`);
    } catch (e) {
      setError(toAppError(e));
      setBusy(false);
    }
  };

  const facts = [
    ['Total time', `${number(job.metrics?.seconds_total, 1)} s`],
    ['Voice similarity (SECS)', number(job.metrics?.secs)],
    ['Real-time factor (RTF)', number(job.metrics?.rtf)],
    ['Model', modelLabel(job.model)],
    ['Checkpoint', model?.checkpoint ?? '—'],
    ['Noise added to sample', job.add_noise ? `${job.add_noise} dB SNR` : 'None'],
  ];

  return (
    <details className="w-full rounded-lg border bg-surface">
      <summary className="flex cursor-pointer flex-wrap items-center justify-center gap-x-24 gap-y-4 rounded-lg px-24 py-16">
        <span className="type-label-sm">For the nerds ↓</span>
        <span className="type-body-sm text-secondary">
          {number(job.metrics?.seconds_total, 1)} s · {modelLabel(job.model)} · SECS{' '}
          {number(job.metrics?.secs)} · Add noise · Compare models
        </span>
      </summary>
      <div className="flex flex-col gap-24 border-t p-24">
        <dl className="grid gap-16 tablet:grid-cols-3">
          {facts.map(([name, value]) => (
            <div key={name} className="flex min-w-0 flex-col gap-4">
              <dt className="type-body-sm text-secondary">{name}</dt>
              <dd className="type-label break-words">{value}</dd>
            </div>
          ))}
        </dl>
        {run && voice && (
          <>
            <div className="flex flex-col gap-12">
              <p className="type-label">Add noise to your sample and try again</p>
              <div className="flex flex-wrap gap-12">
                {([0, 20, 10] as const)
                  .filter((n) => n !== job.add_noise)
                  .map((n) => (
                    <Button
                      key={n}
                      variant="quiet"
                      disabled={busy}
                      label={n ? `${n} dB SNR` : 'No noise'}
                      onClick={() => rerun(job.model, n)}
                    />
                  ))}
              </div>
            </div>
            <div className="flex flex-col gap-12">
              <p className="type-label">Same sentence, another model</p>
              <div className="flex flex-wrap gap-12">
                {models
                  .filter((m) => m.id !== job.model)
                  .map((m) => (
                    <Button
                      key={m.id}
                      variant="quiet"
                      disabled={busy}
                      label={m.label}
                      onClick={() => rerun(m.id, job.add_noise)}
                    />
                  ))}
              </div>
            </div>
          </>
        )}
        {error && <ErrorCard inset error={error} onAction={() => setError(null)} />}
      </div>
    </details>
  );
}

const ratings: [Rating, string][] = [
  [1, 'Not really'],
  [2, 'Kinda'],
  [3, 'Spot on'],
];

function RatingRow({ jobId }: { jobId: string }) {
  const [rating, setRating] = useState<Rating | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const rate = async (value: Rating) => {
    setSaving(true);
    setFailed(false);
    try {
      await api.rate(jobId, value);
      setRating(value);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-8">
      <div
        role="group"
        aria-label="Does it sound like you?"
        className="flex flex-wrap items-center justify-center gap-12"
      >
        <span>Does it sound like you?</span>
        {ratings.map(([value, label]) => (
          <button
            key={value}
            type="button"
            disabled={saving}
            aria-pressed={rating === value}
            onClick={() => rate(value)}
            className={`type-body-sm rounded-full border px-16 py-8 ${
              rating === value
                ? 'border-ink bg-action-strong text-on-dark'
                : 'bg-surface hover:border-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p role="status" className="type-body-sm text-secondary">
        {failed ? 'We couldn’t save that. Please try again.' : rating && 'Thanks, saved.'}
      </p>
    </div>
  );
}

function Ready({ job, jobId }: { job: Job; jobId: string }) {
  const { voice, setText } = useSession();
  const navigate = useNavigate();
  const url = job.audio_url ? api.fileUrl(job.audio_url) : undefined;
  const player = usePlayer(url);
  const [peaks, setPeaks] = useState<Float32Array | null>(null);
  const [audioFailed, setAudioFailed] = useState(false);
  const secs = job.metrics?.secs;

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('audio'))))
      .then((blob) => readPeaks(blob))
      .then((p) => {
        if (!controller.signal.aborted) setPeaks(p);
      })
      .catch(() => {
        if (!controller.signal.aborted) setAudioFailed(true);
      });
    return () => controller.abort();
  }, [url]);

  return (
    <main className="mx-auto flex w-full max-w-focus flex-col items-center gap-32">
      <div className="flex flex-col items-center gap-12 text-center">
        <h1 className="type-heading-1">Your voice is ready.</h1>
        <Chip variant="accent">AI-generated audio</Chip>
        {job.is_stub && (
          <p className="type-body-sm text-accent">
            Placeholder audio — our trained model isn’t connected yet, so there are no scores
          </p>
        )}
      </div>

      <div className="on-dark flex w-full flex-col gap-32 rounded-xl bg-inverse p-24 text-on-dark shadow-lg tablet:p-40">
        <div className="flex items-center gap-24">
          <PlayButton
            size="large"
            tone="ai"
            playing={player.playing}
            disabled={!url || audioFailed}
            onClick={player.toggle}
            aria-label="Play your AI voice"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-8">
            {peaks && (
              <Waveform
                source={peaks}
                color="wave-ai"
                size="large"
                progress={player.progress}
                label="Waveform of your AI voice"
              />
            )}
            {audioFailed && <p>We couldn’t load the audio. Refresh the page to try again.</p>}
            {voice && (
              <Waveform
                source={voice.peaks}
                color="wave-original"
                label="Waveform of your recording"
                className="opacity-faded"
              />
            )}
          </div>
        </div>
        <div className="flex items-center justify-center gap-24">
          <span className="type-heading-2 text-highlight-on-dark">
            {secs == null ? '—' : `${Math.round(secs * 100)}%`}
          </span>
          <div>
            <p className="type-label">sounds like you</p>
            <p className="type-body-sm text-secondary-on-dark">
              {secs == null ? 'not measured' : 'voice similarity'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-12">
        {url && (
          <ButtonLink download to={`${url}?download=true`} label="Download" variant="strong" />
        )}
        <Button
          variant="secondary"
          label="Try another sentence"
          onClick={() => {
            setText('');
            navigate('/#try');
          }}
        />
      </div>

      <NerdPanel job={job} jobId={jobId} />
      <RatingRow jobId={jobId} />
    </main>
  );
}

export default function Result() {
  const { jobId = '' } = useParams();
  const { job, error, retry } = useJob(jobId);
  const navigate = useNavigate();
  const unfinished = job !== null && job.status !== 'done';

  useEffect(() => {
    if (unfinished) navigate(`/loading/${jobId}`, { replace: true });
  }, [unfinished, jobId, navigate]);

  if (error) {
    return (
      <main className="mx-auto w-full max-w-focus">
        <h1 className="sr-only">Result unavailable</h1>
        <ErrorCard
          error={error}
          onAction={() => (error.code === 'offline' ? retry() : navigate('/#try'))}
        />
      </main>
    );
  }
  if (!job || unfinished) return <main aria-busy="true" />;
  return <Ready key={jobId} job={job} jobId={jobId} />;
}
