import type { ReactNode } from 'react';
import generator from '../../../docs/diagrams/echo-generator.svg?raw';
import liveTranscript from '../../../docs/diagrams/live-transcript.svg?raw';
import pipelineEarly from '../../../docs/diagrams/echo-pipeline-early.svg?raw';
import pipeline from '../../../docs/diagrams/echo-pipeline.svg?raw';
import system from '../../../docs/diagrams/system.svg?raw';
import trainingEarly from '../../../docs/diagrams/training-early.svg?raw';
import trainingPairs from '../../../docs/diagrams/training.svg?raw';
import versions from '../../../docs/diagrams/versions.svg?raw';
import { Brand } from '../components/Brand';
import { Card } from '../components/Card';
import { DataTable } from '../components/DataTable';
import { Diagram } from '../components/Diagram';
import { Disclosure } from '../components/Disclosure';
import { TextLink } from '../components/TextLink';
import { conversionScores, models, names, parts, readingScores, training } from '../data/models';

const REPOSITORY = 'https://github.com/anandiooo/u-echo-SR_DL-AOL';

const steps = [
  [
    'A standard voice reads your text',
    'Our models cannot read, so a ready-made one does it first.',
  ],
  ['We take the words and the melody', 'What is said and how the pitch moves, not who says it.'],
  ['We listen to your recording', 'Your voice becomes a short list of numbers.'],
  ['Our model puts them together', 'It draws the sound of those words in your voice.'],
  ['The drawing becomes audio', 'You can play it, download it and rate it.'],
];

const hearing = [
  ['You talk', 'Your browser sends the sound in small pieces, ten times a second.'],
  ['Words appear', 'Whisper, a ready-made model on our own computer, writes down what it has heard so far.'],
  ['The text settles', 'It listens again as you go on. Pale words may still change, settled ones rarely do.'],
];

const rows = (cells: ReactNode[][]) => cells.map((c) => ({ cells: c }));

interface SectionProps {
  title: string;
  intro: ReactNode;
  children: ReactNode;
}

const Section = ({ title, intro, children }: SectionProps) => (
  <section className="reveal flex flex-col gap-32">
    <div className="flex flex-col gap-12">
      <h2 className="type-heading-2">{title}</h2>
      <p className="max-w-intro text-secondary">{intro}</p>
    </div>
    <div className="flex flex-col gap-24">{children}</div>
  </section>
);

export default function About() {
  return (
    <main className="flex flex-col gap-48 tablet:gap-96">
      <header className="animate-rise flex flex-col gap-24">
        <h1 className="type-display">
          What is <Brand />?
        </h1>
        <p className="type-body-lg max-w-intro text-secondary">
          <Brand /> copies your voice. Record up to a minute, type a sentence, and hear it back in
          your own voice. Or say your text out loud, and it is written down while you talk.
        </p>
        <TextLink to="/#try">Try it →</TextLink>
      </header>

      <Section
        title="Manual voice-over eats up lecturers’ time"
        intro="We made echo for people like Bu Rina, our example user."
      >
        <div className="grid gap-24 desktop:grid-cols-3">
          <Card tint="highlight" overline="Example user" title="Bu Rina, 38, lecturer">
            <p>“It’s tiring to voice every explanation in my videos myself.”</p>
            <p>She makes and updates about 20 lecture videos per semester.</p>
          </Card>
          <Card title="The problem">
            <p>
              Every new or changed topic means recording, starting over after a mistake, editing,
              then uploading. Yet students are more comfortable hearing their own lecturer’s voice.
            </p>
          </Card>
          <Card title="What Bu Rina needs">
            <p>
              Explain the topic out loud once, correct the text, and have it read out in her own
              voice. Later changes only need typing.
            </p>
          </Card>
        </div>
      </Section>

      <Section
        title="How it writes down what you say"
        intro="The live transcript does not wait until you finish. No outside speech service hears you, and your speech is never saved."
      >
        <ol className="grid gap-24 desktop:grid-cols-3">
          {hearing.map(([title, body], i) => (
            <li key={title} className="flex">
              <Card className="w-full" overline={`Step ${i + 1}`} title={title} body={body} />
            </li>
          ))}
        </ol>
        {/* HEARING_SCORES */}
        <TextLink to="/transcribe">Try the live transcript →</TextLink>
      </Section>

      <Section
        title="How it makes your voice"
        intro="Five steps, a few seconds. The rhythm and accent come from the standard voice, not from you."
      >
        <ol className="grid gap-24 tablet:grid-cols-2 desktop:grid-cols-5 tablet:[&>:last-child]:col-span-2 desktop:[&>:last-child]:col-span-1">
          {steps.map(([title, body], i) => (
            <li key={title} className="flex">
              <Card className="w-full" overline={`Step ${i + 1}`} title={title} body={body} />
            </li>
          ))}
        </ol>
      </Section>

      <Section
        title="Our four models"
        intro="We trained four versions. They share one design, but listen with different tools and practised in different ways."
      >
        <div className="grid gap-24 tablet:grid-cols-2">
          {models.map((m) => (
            <Card key={m.name} title={m.name} body={m.lead}>
              <dl className="flex flex-col gap-12">
                <div className="flex flex-col gap-4">
                  <dt className="type-label">Good</dt>
                  <dd>{m.good}</dd>
                </div>
                <div className="flex flex-col gap-4">
                  <dt className="type-label">Not so good</dt>
                  <dd>{m.weak}</dd>
                </div>
              </dl>
            </Card>
          ))}
        </div>
        <p className="max-w-intro">
          The app also has two ready-made models we did not train: Qwen3-TTS, the default for now,
          and kNN-VC. Both copy voices better than ours do.
        </p>
      </Section>

      <Section
        title="How well it works"
        intro="Not well enough yet. A separate model scores how alike two voices are. Two real clips of one person get 0.64."
      >
        <DataTable
          caption="Scores when reading text, as in the app"
          columns={['Reading text', ...names]}
          rows={rows(readingScores)}
        />
        <Disclosure
          title="Starting from a real recording"
          note="Another test, with 15 pairs of speakers"
        >
          <DataTable
            caption="Scores when starting from a real recording"
            columns={['Model', 'Like the target ↑', 'Like the original ↓', 'Closer to the target']}
            rows={rows(conversionScores)}
          />
          <p className="max-w-intro">
            Here echo-v2 and echo-v3 mostly keep the original voice. They practised with the
            standard voice, which is what the app uses. Do not compare these numbers with the table
            above: the tests are different.
          </p>
        </Disclosure>
      </Section>

      <Section
        title="Look inside"
        intro="For the curious. In the diagrams of our models, yellow marks what we trained or where your voice comes in."
      >
        <Disclosure title="The whole system" note="From your browser to the GPU and back">
          <Diagram svg={system} label="The whole system" />
          <p className="max-w-intro">
            It is the same for every model. Jobs wait in a queue, because the GPU makes one sentence
            at a time.
          </p>
        </Disclosure>
        <Disclosure title="From your speech to text" note="Every step of the live transcript">
          <Diagram svg={liveTranscript} label="How the live transcript works" />
        </Disclosure>
        <Disclosure title="From text to your voice" note="Every step, for each pair of models">
          <h3 className="type-heading-3">echo-v0 and echo-v1</h3>
          <Diagram svg={pipelineEarly} label="How echo-v0 and echo-v1 make your voice" />
          <h3 className="type-heading-3">echo-v2 and echo-v3</h3>
          <Diagram svg={pipeline} label="How echo-v2 and echo-v3 make your voice" />
        </Disclosure>
        <Disclosure title="The four models compared" note="What they listen with, and their size">
          <Diagram svg={versions} label="The four models compared" />
          <DataTable
            caption="Parts of each model"
            columns={['Part', ...names]}
            rows={rows(parts)}
          />
          <p className="max-w-intro">
            Sizes are in millions of parameters. The voice encoder of echo-v0 and echo-v1 learned to
            imitate another model, XTTS, but matches it only partly (0.66 out of 1). That may be one
            reason they copy voices weakly.
          </p>
        </Disclosure>
        <Disclosure title="Inside the generator" note="The part that draws your voice">
          <Diagram svg={generator} label="Inside the generator" />
          <p className="max-w-intro">
            It squeezes the words down to remove traces of the first speaker, adds the melody, then
            passes both through eight blocks. Your voice steers every block.
          </p>
        </Disclosure>
        <Disclosure title="How they were trained" note="Two recipes, and all the settings">
          <p className="max-w-intro">
            All four learned from LibriTTS, a set of English audiobooks: 213 speakers for training,
            13 others for checking and 13 others for testing. A second network, the discriminator,
            tries to spot generated sound. Our model learns to fool it.
          </p>
          <h3 className="type-heading-3">echo-v0 and echo-v1: copy, then convert</h3>
          <Diagram svg={trainingEarly} label="How echo-v0 and echo-v1 were trained" />
          <h3 className="type-heading-3">echo-v2 and echo-v3: matched pairs</h3>
          <Diagram svg={trainingPairs} label="How echo-v2 and echo-v3 were trained" />
          <DataTable
            caption="Training settings"
            columns={['Setting', ...names]}
            rows={rows(training)}
          />
        </Disclosure>
      </Section>

      <Section
        title="Your voice stays yours"
        intro="Only use a voice with permission. We delete your recording after processing, never train on it, and label every result as AI-generated."
      >
        <div className="flex flex-wrap gap-24">
          <TextLink href={REPOSITORY}>See the code →</TextLink>
          <TextLink href={`${REPOSITORY}/blob/main/docs/AI_USAGE_LOG.md`}>
            How we used AI tools →
          </TextLink>
        </div>
      </Section>
    </main>
  );
}
