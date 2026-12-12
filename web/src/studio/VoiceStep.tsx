import { Brand } from '../components/Brand';
import { flushSync } from 'react-dom';
import { useRef, useState, type DragEvent } from 'react';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { ErrorCard } from '../components/ErrorCard';
import { Morph } from '../components/Morph';
import { MAX_SECONDS, RecordButton } from '../components/RecordButton';
import { api } from '../lib/api';
import { readPeaks } from '../lib/audio';
import { AppError, toAppError } from '../lib/errors';
import { useSession } from '../lib/session';
import { useRecorder } from '../lib/useRecorder';

const MAX_BYTES = 10 * 1024 * 1024;

export function VoiceStep() {
  const { voice, setVoice, setRun, setStep, models, loadModels } = useSession();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [dragging, setDragging] = useState(false);
  const recordRow = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const submit = async (audio: Blob, filename: string) => {
    setError(null);
    setChecking(true);
    try {
      if (audio.size > MAX_BYTES) {
        throw new AppError(
          'bad_file',
          'Please upload a WAV, MP3, or M4A file under 10 MB.',
          'Choose another file',
        );
      }
      const result = await api.enroll(audio, filename);
      // The server accepted it, so a browser that can't draw this format is not an error.
      const peaks = await readPeaks(audio).catch(() => null);
      if (!models.length) loadModels();
      setVoice({
        id: result.voice_id,
        seconds: result.duration_s,
        audio,
        url: URL.createObjectURL(audio),
        peaks,
      });
      setRun(null); // it was made with the old voice
      setStep(2);
    } catch (e) {
      setError(toAppError(e));
      setChecking(false);
    }
  };

  const recorder = useRecorder(MAX_SECONDS, (audio) => void submit(audio, 'recording'));
  const state = recorder.recording ? 'recording' : checking ? 'checking' : 'idle';
  const busy = checking || recorder.recording;

  const record = () => {
    if (recorder.recording) return recorder.stop();
    recorder.start().catch((e) => setError(toAppError(e)));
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
        Read the passage below out loud. 30 seconds to 1 minute of clear speech helps <Brand /> copy
        your voice more accurately.
      </p>
      <div className="flex flex-col gap-16 rounded-md border bg-surface p-16 tablet:p-24">
        <div className="flex flex-wrap items-center justify-between gap-8">
          <p className="type-overline text-accent">READ THIS OUT LOUD</p>
          <Chip variant="accent">About 40 seconds</Chip>
        </div>
        <p className="type-body-lg font-medium">
          Good morning, everyone. Today I want to tell you a short story about a quiet village by
          the river. Every summer, children gather near the old bridge to watch the boats drift
          past. Some of them laugh, some of them sing, and a few just sit and think. Have you ever
          noticed how the water sounds different at night? It hums softly, almost like a song. My
          favorite number is seven, and my favorite color is deep green. Thank you for listening —
          now let’s begin.
        </p>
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
            />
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
