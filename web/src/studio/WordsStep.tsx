import { useRef, useState } from 'react';
import { Button } from '../components/Button';
import { ChoiceChip } from '../components/ChoiceChip';
import { ErrorCard } from '../components/ErrorCard';
import { Morph } from '../components/Morph';
import { Select } from '../components/Select';
import { TextArea } from '../components/TextArea';
import { TextLink } from '../components/TextLink';
import { AppError, toAppError } from '../lib/errors';
import { useSession } from '../lib/session';

const MAX_CHARS = 500;

const samples = [
  [
    'Good morning everyone…',
    'Good morning everyone, today I’d like to talk about how neural networks learn from data.',
  ],
  ['Today’s topic is…', 'Today’s topic is how computers learn to understand human speech.'],
  ['Let’s recap…', 'Let’s recap what we covered last week before we move on to something new.'],
];

export function WordsStep() {
  const { text, setText, setStep, models, model, setModel, loadModels, generate } = useSession();
  const [error, setError] = useState<AppError | null>(null);
  const [sending, setSending] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const length = text.trim().length;

  const change = (value: string) => {
    setText(value);
    setError(null);
  };

  const speak = async () => {
    if (!length) {
      return setError(
        new AppError(
          'empty_text',
          'Type a sentence in English for your voice to read.',
          'Focus text box',
        ),
      );
    }
    if (length > MAX_CHARS) {
      return setError(
        new AppError(
          'text_too_long',
          `Keep it under ${MAX_CHARS} characters so it finishes in time. You’re at ${length}.`,
          'Shorten text',
        ),
      );
    }
    setError(null);
    setSending(true);
    try {
      await generate(text.trim(), model);
    } catch (e) {
      setError(toAppError(e));
      setSending(false);
    }
  };

  const recover = (code: string) => {
    setError(null);
    if (code === 'empty_text' || code === 'text_too_long') textarea.current?.focus();
    else if (code === 'voice_expired') setStep(1);
    else void speak();
  };

  return (
    <Morph watch={error?.code ?? ''} className="flex flex-col gap-32">
      <p className="text-secondary">
        Type anything in English, or{' '}
        <TextLink to="/transcribe" inline>
          say it out loud
        </TextLink>
        . It’ll be read in your voice.
      </p>
      <div className="flex flex-col gap-12">
        <div className="flex flex-wrap items-center gap-8">
          <span className="type-body-sm text-secondary">Try:</span>
          {samples.map(([label, sentence]) => (
            <ChoiceChip
              key={label}
              label={label}
              disabled={sending}
              onClick={() => {
                change(sentence);
                textarea.current?.focus();
              }}
            />
          ))}
        </div>
        <TextArea
          ref={textarea}
          id="words"
          label="Text for your voice to read"
          value={text}
          onChange={change}
          limit={MAX_CHARS}
          error={error?.code === 'empty_text' || error?.code === 'text_too_long'}
          disabled={sending}
        >
          {models.length ? (
            <Select
              label="Model"
              options={models.map((m) => ({ value: m.id, label: m.label }))}
              value={model}
              onChange={setModel}
              disabled={sending}
            />
          ) : (
            <TextLink onClick={loadModels}>Load models again</TextLink>
          )}
          <div className="ml-auto">
            <Button label="Make it speak" loading={sending} disabled={!model} onClick={speak} />
          </div>
        </TextArea>
      </div>
      {error && <ErrorCard inset error={error} onAction={() => recover(error.code)} />}
    </Morph>
  );
}
