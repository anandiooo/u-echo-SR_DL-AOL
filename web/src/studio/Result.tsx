import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '../components/Button';
import { ChoiceChip } from '../components/ChoiceChip';
import { ErrorCard } from '../components/ErrorCard';
import { Morph } from '../components/Morph';
import { PlayButton } from '../components/PlayButton';
import { SegmentedControl } from '../components/SegmentedControl';
import { TextLink } from '../components/TextLink';
import { Waveform } from '../components/Waveform';
import { api } from '../lib/api';
import { readPeaks } from '../lib/audio';
import { toAppError, type AppError } from '../lib/errors';
import { useSession, type Run } from '../lib/session';
import type { Job, NoiseLevel, Rating } from '../lib/types';
import { usePlayer } from '../lib/usePlayer';

const number = (value: number | null | undefined, digits = 2) =>
  value == null ? '—' : value.toFixed(digits);

function NerdPanel({ job, run }: { job: Job; run: Run }) {
  const { models, modelLabel, generate } = useSession();
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);

  const rerun = async (model: string, noise: NoiseLevel) => {
    setBusy(true);
    setError(null);
    try {
      await generate(run.text, model, noise);
    } catch (e) {
      setError(toAppError(e));
      setBusy(false);
    }
  };

  const mcd = job.metrics?.mcd;
  const facts = [
    ['Voice similarity (SECS)', number(job.metrics?.secs)],
    ['Mel distortion (MCD)', mcd == null ? '—' : `${number(mcd)} dB`],
    ['Real-time factor (RTF)', number(job.metrics?.rtf)],
    ['Total time', `${number(job.metrics?.seconds_total, 1)} s`],
    ['Checkpoint', models.find((m) => m.id === job.model)?.checkpoint ?? '—'],
    ['Noise added to sample', job.add_noise ? `${job.add_noise} dB SNR` : 'None'],
  ];

  return (
    <div id="nerds" className="flex flex-col gap-32 rounded-md border bg-surface p-16 tablet:p-24">
      <div className="flex flex-col gap-16">
        <p className="type-label">{modelLabel(job.model)}</p>
        <dl className="grid grid-cols-2 gap-24 tablet:grid-cols-3">
          {facts.map(([name, value]) => (
            <div key={name} className="flex min-w-0 flex-col gap-4">
              <dt className="type-body-sm text-secondary">{name}</dt>
              <dd className="type-label break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex flex-col gap-12">
        <p className="type-label">Add noise to your sample and try again</p>
        <div className="flex flex-wrap gap-8">
          {([0, 20, 10] as const)
            .filter((n) => n !== job.add_noise)
            .map((n) => (
              <ChoiceChip
                key={n}
                disabled={busy}
                label={n ? `${n} dB SNR` : 'No noise'}
                onClick={() => rerun(job.model, n)}
              />
            ))}
        </div>
      </div>
      <div className="flex flex-col gap-12">
        <p className="type-label">Compare models with the same sentence</p>
        <div className="flex flex-wrap gap-8">
          {models
            .filter((m) => m.id !== job.model)
            .map((m) => (
              <ChoiceChip
                key={m.id}
                disabled={busy}
                label={m.label}
                onClick={() => rerun(m.id, job.add_noise)}
              />
            ))}
        </div>
      </div>
      {error && <ErrorCard inset error={error} onAction={() => setError(null)} />}
    </div>
  );
}

const ratings: [Rating, string][] = [
  [1, 'Not really'],
  [2, 'Kinda'],
  [3, 'Spot on'],
];

function RatingRow({ run }: { run: Run }) {
  const { setRun } = useSession();
  const { jobId, rating } = run;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const rate = async (value: Rating) => {
    setSaving(true);
    setFailed(false);
    try {
      await api.rate(jobId, value);
      // The user may have started another run while this was saving.
      setRun((r) => (r?.jobId === jobId ? { ...r, rating: value } : r));
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="type-body-sm flex flex-wrap items-center gap-x-12 gap-y-8 text-secondary">
      <span id="rating-label">Does it sound like you?</span>
      <div role="group" aria-labelledby="rating-label" className="flex flex-wrap gap-8">
        {ratings.map(([value, label]) => (
          <ChoiceChip
            key={value}
            label={label}
            pressed={rating === value}
            disabled={saving}
            onClick={() => rate(value)}
          />
        ))}
      </div>
      <span role="status">
        {(failed || rating) && (
          <span key={String(failed)} className="animate-fade">
            {failed ? 'We couldn’t save that. Please try again.' : 'Thanks, saved.'}
          </span>
        )}
      </span>
    </div>
  );
}

export function Result({ job, run }: { job: Job; run: Run }) {
  const { voice, setText, setStep } = useSession();
  const [side, setSide] = useState<'original' | 'ai'>('ai');
  const [peaks, setPeaks] = useState<Float32Array | null>(null);
  const [failed, setFailed] = useState(false);
  const [nerds, setNerds] = useState(true);
  const url = job.audio_url ? api.fileUrl(job.audio_url) : undefined;
  const ai = side === 'ai';
  const player = usePlayer(ai ? url : voice?.url);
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
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [url]);

  return (
    <>
      <p className="text-secondary">
        {job.is_stub
          ? 'Placeholder audio — this model isn’t connected yet, so there are no scores.'
          : 'This is AI-generated audio in your voice.'}
      </p>
      <div className="on-dark flex flex-col items-center gap-24 rounded-lg bg-inverse p-16 text-on-dark tablet:p-24">
        <SegmentedControl
          label="Choose what to play"
          options={[
            { value: 'original', label: 'Original' },
            { value: 'ai', label: 'AI voice' },
          ]}
          value={side}
          onChange={setSide}
        />
        <div className="flex w-full items-center gap-16 tablet:gap-24">
          <PlayButton
            size="large"
            tone={ai ? 'ai' : 'original'}
            playing={player.playing}
            disabled={ai && (!url || failed)}
            onClick={player.toggle}
            aria-label={ai ? 'Play your AI voice' : 'Play your recording'}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-8">
            <Waveform
              source={peaks}
              color="wave-ai"
              size="large"
              progress={ai ? player.progress : 1}
              label="Waveform of your AI voice"
              className={ai ? '' : 'opacity-faded'}
            />
            <Waveform
              source={voice?.peaks ?? null}
              color="wave-original"
              progress={ai ? 1 : player.progress}
              label="Waveform of your recording"
              className={ai ? 'opacity-faded' : ''}
            />
          </div>
        </div>
        {failed && (
          <p className="type-body-sm" role="alert">
            We couldn’t load the audio. Make it again to hear it.
          </p>
        )}
        <div className="flex items-center gap-24">
          <span className="animate-pop type-heading-2 text-highlight-on-dark">
            {secs == null ? '—' : `${Math.max(0, Math.round(secs * 100))}%`}
          </span>
          <div>
            <p className="type-label">sounds like you</p>
            <p className="type-body-sm text-secondary-on-dark">
              {secs == null ? 'not measured' : 'voice similarity'}
            </p>
          </div>
        </div>
      </div>
      <Morph watch={nerds} className="flex flex-col gap-24">
        <div className="flex flex-wrap items-center gap-12">
          {url && (
            <>
              <ButtonLink download to={`${url}?download=true`} label="Download WAV" />
              <ButtonLink
                download
                variant="secondary"
                to={`${url}?download=true&format=mp3`}
                label="Download MP3"
              />
            </>
          )}
          <Button
            variant="secondary"
            label="Try another sentence"
            onClick={() => {
              setText('');
              setStep(2);
            }}
          />
          <div className="tablet:ml-auto">
            <TextLink aria-expanded={nerds} aria-controls="nerds" onClick={() => setNerds(!nerds)}>
              For the nerds {nerds ? '↑' : '↓'}
            </TextLink>
          </div>
        </div>
        {nerds && <NerdPanel job={job} run={run} />}
      </Morph>
      <RatingRow run={run} />
    </>
  );
}
