import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import mic from '../assets/icon-mic.svg';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { ErrorCard } from '../components/ErrorCard';
import { Waveform } from '../components/Waveform';
import { useSession } from '../lib/session';
import { useTranscriber, type TranscriberState } from '../lib/useTranscriber';

const facts = ['Words appear while you talk', 'English only', 'Runs on our own computer'];

const titles: Record<TranscriberState, string> = {
  idle: 'Tap and start talking',
  starting: 'Getting ready…',
  listening: 'Listening… tap to stop',
  finishing: 'Finishing your last words…',
};

const hints: Record<TranscriberState, string> = {
  idle: 'Up to 10 minutes. Your speech is never saved.',
  starting: 'The first time can take half a minute',
  listening: 'Pale words may still change',
  finishing: 'Almost there',
};

const seconds = (value: number | null, digits = 1) =>
  value === null ? '—' : `${value.toFixed(digits)} s`;

export default function Transcribe() {
  const { state, transcript, summary, analyser, error, start, stop } = useTranscriber();
  const { voice, setText, setStep } = useSession();
  const navigate = useNavigate();
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const screen = useRef<HTMLDivElement>(null);

  const { final, stable, tentative, latency } = transcript;
  const text = final.join(' ');
  const listening = state === 'listening';

  // Keep the newest words in view.
  useEffect(() => {
    screen.current?.scrollTo({ top: screen.current.scrollHeight });
  }, [transcript]);

  const toggle = () => {
    setCopied(null);
    if (listening) stop();
    else void start();
  };

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied('yes'),
      () => setCopied('failed'),
    );

  const speak = () => {
    setText(text);
    setStep(voice ? 2 : 1);
    void navigate('/#try');
  };

  const results = summary && [
    ['Words', String(summary.words)],
    ['Time listened', seconds(summary.audio_s)],
    ['Typical delay', seconds(summary.latency_median_s, 2)],
    ['Slow delay (95th percentile)', seconds(summary.latency_p95_s, 2)],
    ['Real-time factor (RTF)', summary.rtf?.toFixed(2) ?? '—'],
    ['Model', summary.model],
  ];

  return (
    <main className="flex flex-col items-center gap-48 tablet:gap-64">
      <header className="flex max-w-studio flex-col items-center gap-24 text-center">
        <h1 className="animate-rise type-display">
          Say it, <em className="text-accent">see it</em>.
        </h1>
        <p className="animate-rise-2 type-body-lg max-w-intro text-secondary">
          Explain your topic out loud and watch it turn into text. Then let <Brand /> read the
          cleaned-up version in your own voice.
        </p>
        <div className="animate-rise-3 flex flex-wrap justify-center gap-8">
          {facts.map((fact) => (
            <Chip key={fact}>{fact}</Chip>
          ))}
        </div>
      </header>

      <section
        aria-label="Live transcript"
        className="animate-rise-4 flex w-full max-w-studio flex-col gap-32 rounded-xl border bg-surface p-24 shadow-lg tablet:p-48"
      >
        <div className="flex items-center gap-16 rounded-lg bg-page p-16">
          <button
            type="button"
            onClick={toggle}
            disabled={state === 'starting' || state === 'finishing'}
            aria-label={listening ? 'Stop the live transcript' : 'Start the live transcript'}
            className={`motion-grow flex h-play-lg w-play-lg shrink-0 items-center justify-center rounded-full text-on-primary disabled:opacity-locked ${
              listening
                ? 'animate-ripple border-ring border-error bg-status-recording'
                : 'bg-action-primary hover:bg-action-primary-pressed'
            }`}
          >
            {listening ? (
              <span className="animate-pop h-icon-md w-icon-md rounded-icon bg-current" />
            ) : (
              <img src={mic} alt="" className={state === 'idle' ? '' : 'animate-pulse'} />
            )}
          </button>
          <div className="flex min-w-0 flex-col gap-4 tablet:shrink-0">
            <p className="type-label" role="status">
              {titles[state]}
            </p>
            <p className="type-body-sm text-secondary">{hints[state]}</p>
          </div>
          {listening && (
            <Waveform
              source={analyser}
              color="status-recording"
              size="small"
              className="hidden tablet:block"
            />
          )}
        </div>

        <div className="on-dark flex flex-col gap-16 rounded-lg bg-inverse p-24 text-on-dark">
          <div className="type-body-sm flex flex-wrap justify-between gap-8 text-secondary-on-dark">
            <span>Live transcript</span>
            <span className="tabular-nums">Delay: {seconds(latency)}</span>
          </div>
          <div
            ref={screen}
            tabIndex={0}
            role="log"
            aria-label="Transcript"
            className="type-body-lg h-transcript overflow-y-auto"
          >
            {text || stable || tentative ? (
              <p>
                {text} {stable} <span className="opacity-tentative">{tentative}</span>
              </p>
            ) : (
              <p className="text-secondary-on-dark">
                {summary ? 'We didn’t hear any words. Try again?' : 'Your words will appear here.'}
              </p>
            )}
          </div>
        </div>

        {error && <ErrorCard inset error={error} onAction={() => void start()} />}

        {state === 'idle' && text && (
          <div className="flex flex-wrap items-center gap-12">
            <Button label="Use it in echo" onClick={speak} />
            <Button label="Copy" variant="secondary" onClick={() => void copy()} />
            <span role="status" className="type-body-sm text-secondary">
              {copied === 'yes' && 'Copied.'}
              {copied === 'failed' && 'We couldn’t copy that. Select the text instead.'}
            </span>
          </div>
        )}

        {results && (
          <dl className="grid grid-cols-2 gap-24 rounded-md border bg-surface p-16 tablet:grid-cols-3 tablet:p-24">
            {results.map(([name, value]) => (
              <div key={name} className="flex min-w-0 flex-col gap-4">
                <dt className="type-body-sm text-secondary">{name}</dt>
                <dd className="type-label break-words">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </main>
  );
}
