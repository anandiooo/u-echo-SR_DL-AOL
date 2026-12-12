import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { ErrorCard } from '../components/ErrorCard';
import { Logo } from '../components/Logo';
import { PlayButton } from '../components/PlayButton';
import { RecordButton } from '../components/RecordButton';
import { Waveform } from '../components/Waveform';
import { heroAi, heroOriginal } from '../data/hero';
import { AppError } from '../lib/errors';

// Developer reference: every variant and state in one place, with sample content.
const errors: [code: string, message: string, action: string][] = [
  [
    'too_noisy',
    'We couldn’t hear your voice clearly. Try a quieter room or move closer to the mic.',
    'Record again',
  ],
  ['too_short', 'We need at least 10 seconds of you talking. Yours was 4 seconds.', 'Record again'],
  ['bad_file', 'Please upload a WAV, MP3, or M4A file under 10 MB.', 'Choose another file'],
  ['empty_text', 'Type a sentence in English for your voice to read.', 'Focus text box'],
  [
    'text_too_long',
    'Keep it under 500 characters so it finishes in time. You’re at 742.',
    'Shorten text',
  ],
  ['busy', 'A lot of people are trying this right now. Try again in a moment.', 'Try again'],
];

const noop = () => {};

const Row = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-16">
    <h2 className="type-heading-3">{title}</h2>
    <div className="flex flex-wrap items-center gap-16">{children}</div>
  </section>
);

export default function Components() {
  return (
    <main className="flex flex-col gap-48">
      <h1 className="type-display">Components</h1>
      <Row title="Button">
        <Button label="Primary" />
        <Button label="Strong" variant="strong" />
        <Button label="Secondary" variant="secondary" />
        <Button label="Quiet" variant="quiet" />
        <Button label="Disabled" disabled />
        <Button label="Loading" loading />
      </Row>
      <Row title="Chip">
        <Chip>Neutral</Chip>
        <Chip variant="accent">Accent</Chip>
        <Chip variant="success">Success</Chip>
        <Chip variant="error">Error</Chip>
      </Row>
      <Row title="Play button">
        <PlayButton aria-label="Small" />
        <PlayButton aria-label="Large" size="large" />
        <PlayButton aria-label="Strong" size="large" tone="strong" />
        <PlayButton aria-label="Original" size="large" tone="original" />
        <PlayButton aria-label="AI, playing" size="large" tone="ai" playing />
      </Row>
      <Row title="Logo">
        <Logo variant="app-icon" />
        <Logo variant="mark-light" />
        <Logo variant="mark-dark" />
        <Logo variant="lockup-light" />
        <Logo variant="lockup-dark" />
      </Row>
      <section className="flex flex-col gap-16">
        <h2 className="type-heading-3">Card</h2>
        <div className="grid gap-24 tablet:grid-cols-3">
          {(['surface', 'muted', 'highlight'] as const).map((tint) => (
            <Card
              key={tint}
              tint={tint}
              overline="01"
              title="Card title"
              body="One or two sentences of supporting text."
            />
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-16">
        <h2 className="type-heading-3">Record button</h2>
        <div className="grid gap-24 desktop:grid-cols-2">
          {(['idle', 'recording', 'checking', 'done'] as const).map((state) => (
            <RecordButton
              key={state}
              state={state}
              seconds={14}
              onToggle={noop}
              onChooseFile={noop}
              onPlay={noop}
            />
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-16">
        <h2 className="type-heading-3">Waveform</h2>
        <div className="flex flex-col gap-24 rounded-xl bg-inverse p-40">
          <Waveform source={heroOriginal} color="wave-original" size="large" />
          <Waveform source={heroAi} color="wave-ai" size="large" progress={0.5} />
        </div>
      </section>
      <section className="flex flex-col gap-16">
        <h2 className="type-heading-3">Errors</h2>
        <div className="grid items-start gap-24 tablet:grid-cols-2 desktop:grid-cols-3">
          {errors.map(([code, message, action]) => (
            <ErrorCard key={code} error={new AppError(code, message, action)} onAction={noop} />
          ))}
        </div>
      </section>
    </main>
  );
}
