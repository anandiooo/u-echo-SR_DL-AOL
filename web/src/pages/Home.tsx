import { useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import checkIcon from '../assets/icon-check-success.svg';
import lockIcon from '../assets/icon-lock.svg';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { ErrorCard } from '../components/ErrorCard';
import { PlayButton } from '../components/PlayButton';
import { MAX_SECONDS, RecordButton } from '../components/RecordButton';
import { Waveform } from '../components/Waveform';
import { heroAi, heroOriginal } from '../data/hero';
import { api } from '../lib/api';
import { readPeaks } from '../lib/audio';
import { AppError, toAppError } from '../lib/errors';
import { useSession } from '../lib/session';
import { usePlayer } from '../lib/usePlayer';
import { useRecorder } from '../lib/useRecorder';

const MAX_CHARS = 500;
const MAX_BYTES = 10 * 1024 * 1024;

// Long enough to pass the 10-second minimum, and it records the speaker's consent.
const PASSAGE =
  'Hi, this is my own voice, and I’m happy for echo to make a copy of it for this demo. I’m reading at my normal pace, in a quiet room, the way I would talk to a class. The quick brown fox jumps over the lazy dog.';

const scrollToStep1 = () => document.getElementById('try')?.scrollIntoView();

function Hero() {
  const { voice } = useSession();
  const player = usePlayer(voice?.url);
  return (
    <header className="grid items-center gap-40 desktop:grid-cols-2 desktop:gap-24">
      <div className="flex flex-col items-start gap-32">
        <h1 className="type-display">
          Hear yourself say <em className="text-accent">anything</em>.
        </h1>
        <p className="type-body-lg text-secondary">
          <strong className="font-semibold text-primary">echo</strong> is an AI voice cloner. It
          learns your voice from a 10-second recording, then reads any English text back in your own
          voice.
        </p>
        <Button label="Record my voice" onClick={scrollToStep1} />
      </div>
      <div className="on-dark flex min-w-0 flex-col items-center gap-24 rounded-xl bg-inverse p-40 text-on-dark shadow-lg">
        <div className="type-body-sm flex items-center gap-8">
          <PlayButton
            tone="original"
            playing={player.playing}
            onClick={voice ? player.toggle : scrollToStep1}
            aria-label={voice ? 'Play your recording' : 'Record your voice to hear it here'}
          />
          Your recording
        </div>
        <Waveform source={voice?.peaks ?? heroOriginal} color="wave-original" size="large" />
        <Waveform source={heroAi} color="wave-ai" size="large" />
        <div className="type-body-sm flex items-center gap-8">
          <PlayButton
            tone="ai"
            onClick={scrollToStep1}
            aria-label="Make your AI voice to hear it here"
          />
          Your AI voice
        </div>
      </div>
    </header>
  );
}

function Step1() {
  const { voice, setVoice, models, loadModels } = useSession();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const player = usePlayer(voice?.url);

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
      const peaks = await readPeaks(audio).catch(() => heroOriginal);
      setVoice({
        id: result.voice_id,
        seconds: result.duration_s,
        audio,
        url: URL.createObjectURL(audio),
        peaks,
      });
      if (!models.length) loadModels();
    } catch (e) {
      setVoice(null);
      setError(toAppError(e));
    } finally {
      setChecking(false);
    }
  };

  const recorder = useRecorder(MAX_SECONDS, (audio) => void submit(audio, 'recording'));

  const record = () => {
    if (recorder.recording) return recorder.stop();
    setError(null);
    setVoice(null);
    recorder.start().catch((e) => setError(toAppError(e)));
  };
  const chooseFile = () => fileInput.current?.click();

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && !checking && !recorder.recording) void submit(file, file.name);
  };

  const state = recorder.recording ? 'recording' : checking ? 'checking' : voice ? 'done' : 'idle';

  return (
    <div
      className="flex min-w-0"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <Card roomy className={`min-h-step-card w-full ${dragging ? 'border-accent' : ''}`}>
        <p className="type-label text-accent">01</p>
        <h3 className="type-heading-3">Lend us your voice</h3>
        <p className="type-body text-secondary">Read aloud: “{PASSAGE}”</p>
        {error ? (
          <ErrorCard
            inset
            error={error}
            onAction={() => {
              if (['bad_file', 'mic_blocked'].includes(error.code)) chooseFile();
              else if (['too_short', 'too_long', 'too_noisy'].includes(error.code)) record();
              else setError(null);
            }}
          />
        ) : (
          <RecordButton
            state={state}
            seconds={state === 'done' ? voice?.seconds : recorder.seconds}
            analyser={recorder.analyser}
            playing={player.playing}
            onToggle={record}
            onChooseFile={chooseFile}
            onPlay={player.toggle}
          />
        )}
        {state === 'done' && !error && (
          <Chip variant="success" icon={checkIcon}>
            Sounds clear — good to go
          </Chip>
        )}
        <input
          ref={fileInput}
          type="file"
          accept=".wav,.mp3,.m4a,audio/wav,audio/mpeg,audio/mp4"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void submit(file, file.name);
          }}
        />
      </Card>
    </div>
  );
}

function Step2() {
  const { voice, setVoice, text, setText, models, model, setModel, generate } = useSession();
  const [error, setError] = useState<AppError | null>(null);
  const [sending, setSending] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const navigate = useNavigate();
  const locked = !voice;
  const length = text.trim().length;

  const speak = async () => {
    setError(null);
    if (!length) {
      setError(
        new AppError(
          'empty_text',
          'Type a sentence in English for your voice to read.',
          'Focus text box',
        ),
      );
      return;
    }
    if (length > MAX_CHARS) {
      setError(
        new AppError(
          'text_too_long',
          `Keep it under ${MAX_CHARS} characters so it finishes in time. You’re at ${length}.`,
          'Shorten text',
        ),
      );
      return;
    }
    setSending(true);
    try {
      navigate(`/loading/${await generate(text.trim(), model)}`);
    } catch (e) {
      setError(toAppError(e));
      setSending(false);
    }
  };

  const recover = (code: string) => {
    setError(null);
    if (code === 'empty_text' || code === 'text_too_long') textarea.current?.focus();
    else if (code === 'voice_expired') {
      setVoice(null);
      scrollToStep1();
    } else void speak();
  };

  return (
    <Card roomy className={`min-h-step-card ${locked ? 'opacity-locked' : ''}`}>
      <fieldset disabled={locked} className="flex min-w-0 flex-1 flex-col gap-16">
        <div className="flex items-center justify-between">
          <p className="type-label text-accent">02</p>
          {locked && (
            <span className="type-body-sm flex items-center gap-8 rounded-full bg-border px-12 py-8">
              <img src={lockIcon} alt="" />
              Record your voice first
            </span>
          )}
        </div>
        <h3 className="type-heading-3">
          <label htmlFor="words">Tell it what to say</label>
        </h3>
        <textarea
          id="words"
          ref={textarea}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          placeholder="“Good morning everyone, today I’d like to talk about…”"
          aria-describedby="word-count"
          className="type-quote min-h-textarea w-full flex-1 resize-none rounded-lg bg-page px-24 py-16 placeholder:text-secondary"
        />
        <p
          id="word-count"
          className={`type-body-sm ${length > MAX_CHARS ? 'text-status-error-text' : 'text-secondary'}`}
        >
          {length} / {MAX_CHARS} characters
        </p>
        {error && <ErrorCard inset error={error} onAction={() => recover(error.code)} />}
        <div className="flex flex-wrap items-center justify-between gap-12">
          <select
            aria-label="Model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="type-body-sm rounded-full border bg-transparent px-16 py-12"
          >
            {models.length === 0 && <option value="">Model · —</option>}
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                Model · {m.label}
              </option>
            ))}
          </select>
          <Button
            variant="strong"
            label="Make it speak"
            loading={sending}
            disabled={!model}
            onClick={speak}
          />
        </div>
      </fieldset>
    </Card>
  );
}

const how = [
  {
    title: 'Your voice becomes a fingerprint',
    body: 'A speaker encoder turns your sample into a voice embedding.',
    tint: 'muted',
    badge: 'bg-surface',
  },
  {
    title: 'Our model writes new speech',
    body: 'The trained model generates speech from your text in that voice.',
    tint: 'highlight',
    badge: 'bg-surface',
  },
  {
    title: 'Sound comes back to life',
    body: 'A vocoder turns the spectrogram into audio you can play.',
    tint: 'surface',
    badge: 'bg-muted',
  },
] as const;

export default function Home() {
  return (
    <>
      <main className="flex flex-col gap-64 tablet:gap-96">
        <Hero />
        <section id="try" className="flex scroll-mt-24 flex-col gap-24">
          <h2 className="type-heading-2">Two steps. That’s it.</h2>
          <div className="grid gap-24 desktop:grid-cols-2">
            <Step1 />
            <Step2 />
          </div>
        </section>
        <section id="how" className="flex scroll-mt-24 flex-col gap-24">
          <h2 className="type-heading-2">What happens under the hood</h2>
          <ol className="grid gap-24 tablet:grid-cols-2 desktop:grid-cols-3">
            {how.map((step, i) => (
              <li key={step.title} className="flex">
                <Card roomy tint={step.tint} className="w-full">
                  <span
                    className={`type-label flex h-badge w-badge items-center justify-center rounded-full ${step.badge}`}
                  >
                    {i + 1}
                  </span>
                  <h3 className="type-heading-3">{step.title}</h3>
                  <p className="type-body text-secondary">{step.body}</p>
                </Card>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="type-body-sm border-t pt-32 text-center text-secondary">
        Your sample is deleted after processing · Every result is labeled as AI-generated
      </footer>
    </>
  );
}
