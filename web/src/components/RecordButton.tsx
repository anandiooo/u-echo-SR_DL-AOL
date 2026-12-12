import type { ReactNode } from 'react';
import mic from '../assets/icon-mic.svg';
import { formatTime } from '../lib/audio';
import { PlayButton } from './PlayButton';
import { Waveform } from './Waveform';

export const MAX_SECONDS = 30;

interface RecordButtonProps {
  state: 'idle' | 'recording' | 'checking' | 'done';
  seconds?: number;
  analyser?: AnalyserNode | null;
  playing?: boolean;
  /** Starts or stops recording. A native button, so Space and Enter work. */
  onToggle: () => void;
  onChooseFile: () => void;
  onPlay: () => void;
}

const textButton = 'underline underline-offset-4 hover:text-primary';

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
  analyser,
  playing,
  onToggle,
  onChooseFile,
  onPlay,
}: RecordButtonProps) {
  if (state === 'recording') {
    return (
      <div className="flex flex-col gap-16">
        <Row
          control={
            <button
              type="button"
              onClick={onToggle}
              aria-label="Stop recording"
              className="flex h-play-lg w-play-lg shrink-0 items-center justify-center rounded-full border-ring border-error bg-status-recording text-on-primary"
            >
              <span className="h-icon-md w-icon-md rounded-sm bg-current" />
            </button>
          }
          title="Recording… tap to stop"
          hint="Read the sentence above out loud"
        />
        <div className="flex items-center gap-12">
          {analyser && <Waveform source={analyser} color="status-recording" size="small" />}
          <span className="type-body-sm shrink-0 tabular-nums" role="timer">
            {formatTime(seconds)} / {formatTime(MAX_SECONDS)}
          </span>
        </div>
      </div>
    );
  }
  if (state === 'done') {
    return (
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
            <button type="button" className={textButton} onClick={onPlay}>
              Play it back
            </button>
            {' · '}
            <button type="button" className={textButton} onClick={onToggle}>
              Re-record
            </button>
          </>
        }
      />
    );
  }
  const checking = state === 'checking';
  return (
    <Row
      control={
        <button
          type="button"
          onClick={onToggle}
          disabled={checking}
          aria-label="Start recording"
          className="flex h-play-lg w-play-lg shrink-0 items-center justify-center rounded-full bg-action-primary hover:bg-action-primary-pressed disabled:opacity-locked"
        >
          <img src={mic} alt="" className={checking ? 'animate-pulse' : ''} />
        </button>
      }
      title={checking ? 'Checking your sample…' : 'Tap to record'}
      hint={
        checking ? (
          'This only takes a moment'
        ) : (
          <>
            10–30 seconds · or{' '}
            <button type="button" className={textButton} onClick={onChooseFile}>
              drop an audio file
            </button>
          </>
        )
      }
    />
  );
}
