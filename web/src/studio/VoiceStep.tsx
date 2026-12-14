import { Brand } from '../components/Brand';
import { flushSync } from 'react-dom';
import { useMemo, useRef, useState, type DragEvent } from 'react';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { ErrorCard } from '../components/ErrorCard';
import { Morph } from '../components/Morph';
import { RecordButton } from '../components/RecordButton';
import { api } from '../lib/api';
import { readPeaks } from '../lib/audio';
import { AppError, toAppError } from '../lib/errors';
import { compare, PASSAGE } from '../lib/reading';
import { MAX_SECONDS, MIN_SECONDS } from '../lib/sample';
import { useSession } from '../lib/session';
import { useReading } from '../lib/useReading';
import { useRecorder } from '../lib/useRecorder';

const MAX_BYTES = 20 * 1024 * 1024;
const LAST_WORDS = 8; // how much of the transcript fits on one line
const nobody = new Set<number>();

/** The text to read. Words change colour once speech recognition has heard them. */
function Passage({ read }: { read: Set<number> }) {
  let position = -1;
  return (
    <p className="type-body-lg font-medium">
      {PASSAGE.split(' ').map((word, n) => {
        if (/[a-z]/i.test(word)) position++; // a dash is not a word
        return (
          <span key={n} className={`transition-colors ${read.has(position) ? 'text-accent' : ''}`}>
            {word}{' '}
          </span>
        );
      })}
    </p>
  );
}

/** The newest words we heard. Pale words may still change. */
function LastWords({ settled, newer }: { settled: string; newer: string }) {
  const pale = newer.split(/\s+/).filter(Boolean).slice(-LAST_WORDS);
  const solid = settled.split(/\s+/).filter(Boolean);
  return (
    <span className="text-primary">
      {solid.slice(Math.max(0, solid.length + pale.length - LAST_WORDS)).join(' ')}{' '}
      <span className="opacity-tentative">{pale.join(' ')}</span>
    </span>
  );
}

export function VoiceStep() {
  const { voice, setVoice, setRun, setStep, models, loadModels } = useSession();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  // Uses a recording we asked about after all.
  const [wayOut, setWayOut] = useState<{ label: string; onClick: () => void } | null>(null);
  const [dragging, setDragging] = useState(false);
  const recordRow = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const reading = useReading();
  const { final, stable, tentative, latency } = reading.heard;
  const { read, total } = useMemo(
    () => compare(`${final} ${stable} ${tentative}`),
    [final, stable, tentative],
  );

  /** `heard`: what speech recognition heard, for recordings. Files may hold any text. */
  const submit = async (audio: Blob, filename: string, heard?: Promise<string | null>) => {
    setError(null);
    setWayOut(null);
    setChecking(true);
    try {
      if (audio.size > MAX_BYTES) {
        throw new AppError(
          'bad_file',
          'Please upload a WAV, MP3, or M4A file under 20 MB.',
          'Choose another file',
        );
      }
      const result = await api.enroll(audio, filename);
      // The server accepted it, so a browser that can't draw this format is not an error.
      const peaks = await readPeaks(audio).catch(() => null);
      if (!models.length) loadModels();
      const accept = () => {
        setVoice({
          id: result.voice_id,
          seconds: result.duration_s,
          audio,
          url: URL.createObjectURL(audio),
          peaks,
        });
        setRun(null); // it was made with the old voice
        setStep(2);
      };
      const text = await heard;
      // Only say so when we could listen. The voice can still be used: it does not need this text.
      const check = text == null ? null : compare(text);
      if (!check || check.isReading) return accept();
      setWayOut({ label: 'Use it anyway', onClick: accept });
      throw new AppError(
        'not_reading',
        `We heard ${check.read.size} of the ${check.total} words. Read the passage out loud, or use this recording if it is clearly your voice.`,
        'Record again',
      );
    } catch (e) {
      setError(toAppError(e));
      setChecking(false);
    }
  };

  const recorder = useRecorder(
    MAX_SECONDS,
    (audio) => void submit(audio, 'recording', reading.finish()),
  );
  const state = recorder.recording ? 'recording' : checking ? 'checking' : 'idle';
  const busy = checking || recorder.recording;

  const record = () => {
    if (recorder.recording) return recorder.stop();
    recorder
      .start()
      .then((stream) => stream && reading.start(stream))
      .catch((e) => setError(toAppError(e)));
  };
  const chooseFile = () => fileInput.current?.click();

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && !busy) void submit(file, file.name);
  };

  return (
    <div
      className="flex flex-col gap-32"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <p className="text-secondary">
        Read the passage below out loud. <Brand /> copies your voice from {MIN_SECONDS} to{' '}
        {MAX_SECONDS} seconds of clear speech.
      </p>
      <div className="flex flex-col gap-16 rounded-md border bg-surface p-16 tablet:p-24">
        <div className="flex flex-wrap items-center justify-between gap-8">
          <p className="type-overline text-accent">READ THIS OUT LOUD</p>
          <Chip variant="accent">
            {recorder.recording && reading.state === 'listening'
              ? `${read.size} of ${total} words`
              : 'About 30 seconds'}
          </Chip>
        </div>
        <Passage read={reading.state === 'off' ? nobody : read} />
      </div>
      <div ref={recordRow}>
        <Morph
          watch={error ? 'error' : state}
          className={`rounded-lg border bg-page transition-colors ${dragging && !error ? 'border-accent' : 'border-transparent'}`}
        >
          {error ? (
            <ErrorCard
              inset
              error={error}
              other={wayOut ?? undefined}
              onAction={() => {
                if (['bad_file', 'mic_blocked'].includes(error.code)) chooseFile();
                else {
                  // Back to the mic, ready for a new try. Focus follows, for keyboard users.
                  flushSync(() => setError(null));
                  recordRow.current?.querySelector('button')?.focus({ preventScroll: true });
                }
              }}
            />
          ) : (
            <RecordButton
              state={state}
              seconds={recorder.seconds}
              analyser={recorder.analyser}
              onToggle={record}
            >
              {reading.state !== 'off' && (
                <div className="type-body-sm flex items-center justify-between gap-12 px-16 pb-16 text-secondary">
                  <p className="min-w-0 truncate">
                    {reading.state === 'starting' ? (
                      'Getting ready to follow along…'
                    ) : (
                      <>
                        We hear: <LastWords settled={`${final} ${stable}`} newer={tentative} />
                      </>
                    )}
                  </p>
                  <span className="shrink-0 tabular-nums">
                    Delay: {latency === null ? '—' : `${latency.toFixed(1)} s`}
                  </span>
                </div>
              )}
            </RecordButton>
          )}
        </Morph>
      </div>
      <div className="flex flex-col gap-12">
        <p className="type-body-sm text-secondary">
          Only record your own voice, or one you have permission to use.
        </p>
        <div className="type-body-sm flex flex-wrap items-center gap-8 text-secondary">
          Prefer a file?
          <Button
            size="small"
            variant="surface"
            label="Upload WAV, MP3 or M4A"
            onClick={chooseFile}
            disabled={busy}
          />
          {voice && (
            <Button
              size="small"
              variant="surface"
              label="Keep my current recording"
              onClick={() => setStep(2)}
              disabled={busy}
            />
          )}
        </div>
      </div>
      <input
        ref={fileInput}
        type="file"
        aria-label="Audio file"
        accept=".wav,.mp3,.m4a,audio/wav,audio/mpeg,audio/mp4"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void submit(file, file.name);
        }}
      />
    </div>
  );
}
