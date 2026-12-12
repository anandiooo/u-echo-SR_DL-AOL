import { Brand } from '../components/Brand';
import { useEffect, useRef, useState } from 'react';
import headphones from '../assets/icon-headphones.svg';
import textIcon from '../assets/icon-text.svg';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { ErrorCard } from '../components/ErrorCard';
import { Morph } from '../components/Morph';
import { PlayButton } from '../components/PlayButton';
import { ProgressBar } from '../components/ProgressBar';
import { Stepper, StepperStep } from '../components/Stepper';
import { TextLink } from '../components/TextLink';
import { api } from '../lib/api';
import { formatTime } from '../lib/audio';
import { toAppError, type AppError } from '../lib/errors';
import { glideToCenter } from '../lib/motion';
import { useSession, type Voice } from '../lib/session';
import { useJob } from '../lib/useJob';
import { usePlayer } from '../lib/usePlayer';
import { Generating } from './Generating';
import { Result } from './Result';
import { VoiceStep } from './VoiceStep';
import { WordsStep } from './WordsStep';

function VoiceSummary({ voice, onEdit }: { voice: Voice; onEdit?: () => void }) {
  const player = usePlayer(voice.url);
  return (
    <>
      <PlayButton
        tone="strong"
        playing={player.playing}
        onClick={player.toggle}
        aria-label="Play your recording"
      />
      {formatTime(voice.seconds)}
      <Chip variant="success">Sounds clear</Chip>
      {onEdit && <TextLink onClick={onEdit}>Re-record</TextLink>}
    </>
  );
}

/** Centers the open step and moves focus to it, but not on the first render. */
function useFollow(phase: string) {
  const card = useRef<HTMLElement>(null);
  const last = useRef(phase);
  useEffect(() => {
    if (last.current === phase) return;
    last.current = phase;
    const heading = card.current?.querySelector<HTMLElement>('[data-step-heading]');
    heading?.focus({ preventScroll: true });
    const panel = heading?.closest<HTMLElement>('[data-step-box]');
    if (panel) glideToCenter(panel);
  }, [phase]);
  return card;
}

export function StudioCard() {
  const { step, setStep, voice, run, setRun, model, generate } = useSession();
  const { job, error, retry } = useJob(run?.jobId);
  const [retryError, setRetryError] = useState<AppError | null>(null);

  const ready = job?.status === 'done';
  const failure = retryError ?? error;
  const busy = step === 3 && !ready && !failure;
  const finished = step === 3 && ready;
  const card = useFollow(step === 3 ? `3-${ready ? 'ready' : 'busy'}` : String(step));

  // The server cancelled it, for example from another tab.
  useEffect(() => {
    if (job?.status !== 'cancelled') return;
    setRun(null);
    setStep(2);
  }, [job?.status, setRun, setStep]);

  const cancel = () => {
    if (run) void api.cancel(run.jobId).catch(() => {}); // Go back even if the server is gone.
    setRun(null);
    setStep(2);
  };

  const recover = async () => {
    setRetryError(null);
    if (!retryError && failure?.code === 'offline') return retry();
    if (!run || (!retryError && failure?.code !== 'generation_failed')) return setStep(2);
    try {
      await generate(run.text, job?.model ?? model, job?.add_noise);
    } catch (e) {
      setRetryError(toAppError(e));
    }
  };

  const status = (n: number, done: boolean) => (step === n ? 'active' : done ? 'done' : 'upcoming');
  const progress = finished ? 1 : { 1: 0.12, 2: 0.5, 3: 0.85 }[step];

  return (
    <section
      id="try"
      ref={card}
      aria-label="Make echo speak in 3 steps"
      className="animate-rise-4 flex w-full max-w-studio scroll-mt-24 flex-col gap-32 tablet:gap-40 rounded-xl border bg-surface p-24 shadow-lg tablet:p-48"
    >
      <div className="flex flex-col gap-16">
        <div className="flex items-center justify-between gap-16">
          <div className="flex flex-col gap-4">
            <p key={`${step}-${finished}`} className="animate-fade type-overline text-accent">
              {finished ? 'ALL 3 STEPS DONE' : `STEP ${step} OF 3`}
            </p>
            <p className="type-label">
              Make <Brand /> speak in 3 steps
            </p>
          </div>
          <Chip>{finished ? 'Done' : 'About 2 minutes'}</Chip>
        </div>
        <ProgressBar value={progress} label="Steps completed" />
      </div>
      <Stepper>
        <StepperStep
          number={1}
          title="Your voice"
          status={status(1, voice !== null)}
          summary={
            voice && <VoiceSummary voice={voice} onEdit={busy ? undefined : () => setStep(1)} />
          }
        >
          <VoiceStep />
        </StepperStep>
        <StepperStep
          number={2}
          title="Your words"
          status={status(2, run !== null)}
          icon={textIcon}
          hint="Type what you want to hear in your voice."
          summary={
            <div className="flex min-w-0 items-center gap-12">
              <span className="line-clamp-1 min-w-0">“{run?.text}”</span>
              {!busy && <TextLink onClick={() => setStep(2)}>Edit</TextLink>}
            </div>
          }
        >
          <WordsStep />
        </StepperStep>
        <StepperStep
          last
          number={3}
          title={busy ? 'Making it speak…' : 'Listen'}
          status={status(3, ready)}
          icon={headphones}
          hint="Your AI voice will appear here."
          summary={
            <>
              Your last result is ready.
              <TextLink onClick={() => setStep(3)}>Listen again</TextLink>
            </>
          }
          aside={busy && <Button variant="secondary" label="Cancel" onClick={cancel} />}
        >
          <Morph
            watch={failure ? 'failed' : ready ? 'ready' : 'busy'}
            className="flex flex-col gap-32"
          >
            {failure ? (
              <div className="pt-16">
                <ErrorCard inset error={failure} onAction={() => void recover()} />
              </div>
            ) : ready && run ? (
              <Result key={run.jobId} job={job} run={run} />
            ) : (
              <Generating job={job} />
            )}
          </Morph>
        </StepperStep>
      </Stepper>
    </section>
  );
}
