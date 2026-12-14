import type { ReactNode } from 'react';
import checkIcon from '../assets/icon-check-success.svg';
import mic from '../assets/icon-mic.svg';
import { formatTime } from '../lib/audio';
import { MAX_SECONDS, MIN_SECONDS } from '../lib/sample';
import { Chip } from './Chip';
import { PlayButton } from './PlayButton';
import { TextLink } from './TextLink';
import { Waveform } from './Waveform';

interface RecordButtonProps {
  state: 'idle' | 'recording' | 'checking' | 'done';
  seconds?: number;
  analyser?: AnalyserNode | null;
  playing?: boolean;
  /** Shown under the waveform while recording. */
  children?: ReactNode;
  /** Starts or stops recording. A native button, so Space and Enter work. */
  onToggle: () => void;
  onPlay?: () => void;
}

function Row({ control, title, hint }: { control: ReactNode; title: string; hint: ReactNode }) {
  return (
    <div className="flex items-center gap-16 rounded-lg bg-page p-16">
      {control}
      <div className="flex min-w-0 flex-col gap-4">
        <p className="type-label" aria-live="polite">
          {title}
        </p>
        <p className="type-body-sm text-secondary">{hint}</p>
      </div>
    </div>
  );
}

export function RecordButton({
  state,
  seconds = 0,
  analyser = null,
  playing,
  children,
  onToggle,
  onPlay,
}: RecordButtonProps) {
  if (state === 'done') {
    return (
      <div className="flex flex-col gap-16">
        <Row
          control={
            <PlayButton
              size="large"
              tone="strong"
              playing={playing}
              onClick={onPlay}
              aria-label="Play your recording"
            />
          }
          title={`Your sample · ${formatTime(seconds)}`}
          hint={
            <>
              <TextLink onClick={onPlay}>Play it back</TextLink>
              {' · '}
              <TextLink onClick={onToggle}>Re-record</TextLink>
            </>
          }
        />
        <Chip variant="success" icon={checkIcon}>
          Sounds clear — good to go
        </Chip>
      </div>
    );
  }
  const checking = state === 'checking';
  const recording = state === 'recording';
  return (
    <div className="rounded-lg bg-page">
      <Row
        control={
          // The same button throughout, so it changes colour in place and keeps focus.
          <button
            type="button"
            onClick={onToggle}
            disabled={checking}
            aria-label={recording ? 'Stop recording' : 'Start recording'}
            className={`motion-grow flex h-play-lg w-play-lg shrink-0 items-center justify-center rounded-full text-on-primary disabled:opacity-locked ${
              recording
                ? 'animate-ripple border-ring border-error bg-status-recording'
                : 'bg-action-primary hover:bg-action-primary-pressed'
            }`}
          >
            {recording ? (
              <span className="animate-pop h-icon-md w-icon-md rounded-icon bg-current" />
            ) : (
              <img src={mic} alt="" className={checking ? 'animate-pulse' : ''} />
            )}
          </button>
        }
        title={
          recording
            ? 'Recording… tap to stop'
            : checking
              ? 'Checking your sample…'
              : 'Tap to record'
        }
        hint={
          recording
            ? seconds < MIN_SECONDS
              ? `Read the passage out loud, for at least ${formatTime(MIN_SECONDS)}`
              : 'Long enough. Stop when you are ready'
            : checking
              ? 'This only takes a moment'
              : `${MIN_SECONDS} to ${MAX_SECONDS} seconds · or drop an audio file`
        }
      />
      {recording && (
        <div className="flex items-center gap-12 px-16 pb-16">
          <Waveform source={analyser} color="status-recording" size="small" />
          <span className="type-body-sm shrink-0 tabular-nums" role="timer">
            {formatTime(seconds)} / {formatTime(MAX_SECONDS)}
          </span>
        </div>
      )}
      {recording && children}
    </div>
  );
}
