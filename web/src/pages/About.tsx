import type { ReactNode } from 'react';
import { Brand } from '../components/Brand';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { DataTable } from '../components/DataTable';
import { Disclosure } from '../components/Disclosure';
import { TextLink } from '../components/TextLink';
import json from '../data/experiments.json';

type Value = string | number | null;
type Share = Record<string, number | null>;

// JSON nulls would otherwise be typed as `null` only, so spell out the shape.
interface Experiments {
  dataset: Record<
    'name' | 'hours' | 'speakers' | 'sample_rate_khz' | 'clip_min_s' | 'clip_max_s',
    Value
  > &
    Record<'gender' | 'accent' | 'split', Share>;
  model: Record<
    | 'embedding_dim'
    | 'mel_bins'
    | 'framework'
    | 'optimizer'
    | 'learning_rate'
    | 'batch_size'
    | 'epochs'
    | 'seed'
    | 'params_generator_m'
    | 'params_discriminator_m'
    | 'why_settings',
    Value
  >;
  runs: Record<'run' | 'change' | 'val_mcd' | 'val_loss' | 'secs' | 'train_min', Value>[];
  experiments: Record<
    'run' | 'change' | 'why' | 'secs' | 'mcd' | 'val_loss' | 'train_time',
    Value
  >[];
  curves: { stage2_starts: number; series: { name: string; values: number[] }[] };
  judge: Record<'audio' | 'target' | 'source' | 'closer', Value>[];
  errors: { speaker: string; pairs: number; mcd: number; margin: number; closer: number }[];
  failures: { percent: Value; name: string; detail: string }[];
  real_world: Record<'seconds_per_sentence' | 'rtf' | 'peak_vram_gb' | 'model_size_mb', Value> & {
    robustness: { condition: string; secs: Value; mcd: Value; verdict: Value }[];
    user_testing: Record<'testers' | 'finished_alone' | 'average_rating' | 'main_feedback', Value>;
  };
  team: { name: Value; role: string }[];
  links: Record<string, string | null>;
}

const data = json as unknown as Experiments;
const { dataset, model, real_world: real } = data;

const fill = (value: Value, unit = '') => (value === null ? '[fill]' : `${value}${unit}`);

interface SectionProps {
  number: string;
  chip: string;
  title: string;
  children: ReactNode;
}

const Section = ({ number, chip, title, children }: SectionProps) => (
  <section className="reveal flex flex-col gap-32" aria-labelledby={`s${number}`}>
    <div className="flex flex-col gap-12">
      <div className="flex items-center gap-12">
        <span className="type-chip text-accent">{number}</span>
        <Chip>{chip}</Chip>
      </div>
      <h2 id={`s${number}`} className="type-heading-2">
        {title}
      </h2>
    </div>
    <div className="flex flex-col gap-24">{children}</div>
  </section>
);

/** At two columns, an odd last card takes the full row instead of leaving a hole. */
const fillRow =
  'tablet:[&>:last-child:nth-child(odd)]:col-span-2 desktop:[&>:last-child:nth-child(odd)]:col-span-1';

const gridCols = {
  2: 'desktop:grid-cols-2',
  3: `tablet:grid-cols-2 desktop:grid-cols-3 ${fillRow}`,
  4: 'tablet:grid-cols-2 desktop:grid-cols-4',
};

const Grid = ({ cols, children }: { cols: keyof typeof gridCols; children: ReactNode }) => (
  <div className={`grid gap-24 ${gridCols[cols]}`}>{children}</div>
);

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="flex max-w-intro list-disc flex-col gap-12 pl-16">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

const Stat = ({ value, label }: { value: string; label: string }) => (
  <Card>
    <div className="flex flex-col gap-4">
      <p className="type-heading-2 break-words text-accent">{value}</p>
      <p className="type-body-sm text-secondary">{label}</p>
    </div>
  </Card>
);

/** The bar stays empty until every share is known, so it never implies data. */
function Shares({ name, shares }: { name: string; shares: Share }) {
  const entries = Object.entries(shares);
  const known = entries.every(([, v]) => v !== null);
  const colors = ['bg-action-primary', 'bg-muted', 'bg-action-strong'];
  return (
    <div className="flex flex-col gap-8">
      <p className="type-label-sm">{name}</p>
      <div className="flex h-16 overflow-hidden rounded-sm border bg-page">
        {known &&
          entries.map(([key, v], i) => (
            <div key={key} className={colors[i % colors.length]} style={{ width: `${v}%` }} />
          ))}
      </div>
      <div className="type-body-sm flex flex-wrap gap-24">
        {entries.map(([key, v]) => (
          <span key={key}>
            {key} {fill(v, '%')}
          </span>
        ))}
      </div>
    </div>
  );
}

const blockTint = { plain: 'bg-page', frozen: 'bg-border', ours: 'bg-muted', data: 'bg-highlight' };
type Block = [title: string, note: string, tint: keyof typeof blockTint];

const FlowRow = ({ blocks }: { blocks: Block[] }) => (
  <ol className="flex flex-wrap items-center gap-12">
    {blocks.map(([title, note, tint], i) => (
      <li key={title} className="flex items-center gap-12">
        {i > 0 && (
          <span aria-hidden className="type-label text-accent">
            →
          </span>
        )}
        <div className={`flex flex-col gap-4 rounded-md p-16 text-center ${blockTint[tint]}`}>
          <span className="type-label">{title}</span>
          <span className="type-body-sm">{note}</span>
        </div>
      </li>
    ))}
  </ol>
);

/** One measurement over all epochs. Each chart has its own scale, so only compare the shapes. */
function Curve({ name, values }: { name: string; values: number[] }) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const x = (i: number) => (i / (values.length - 1)) * 540;
  const y = (v: number) => 195 - ((v - min) / (max - min || 1)) * 185;
  const first = values[0].toFixed(2);
  const last = values[values.length - 1].toFixed(2);
  return (
    <figure className="flex flex-col gap-8 rounded-lg border bg-surface p-24 shadow-sm">
      <figcaption className="flex flex-wrap justify-between gap-x-12 gap-y-4">
        <span className="type-label">{name}</span>
        <span className="type-body-sm text-secondary">
          {first} → {last}
        </span>
      </figcaption>
      <svg
        viewBox="0 0 540 205"
        role="img"
        aria-label={`${name} over ${values.length} epochs, from ${first} to ${last}`}
      >
        <path d="M0 0V204H540" fill="none" stroke="var(--color-border-default)" />
        <path
          d={`M${x(data.curves.stage2_starts - 1)} 0V204`}
          stroke="var(--color-text-secondary)"
          strokeDasharray="4 4"
        />
        <polyline
          points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
          fill="none"
          stroke="var(--color-text-accent)"
          strokeWidth={3}
        />
      </svg>
      <p className="type-body-sm flex justify-between text-secondary" aria-hidden>
        <span>Epoch 1</span>
        <span>Epoch {values.length}</span>
      </p>
    </figure>
  );
}

const rows = (cells: ReactNode[][]) => cells.map((c) => ({ cells: c }));

function ProjectLink({ name }: { name: string }) {
  const url = data.links[name];
  return url ? (
    <TextLink href={url}>{name} →</TextLink>
  ) : (
    <span className="type-label-sm text-secondary">{name} · [fill]</span>
  );
}

export default function About() {
  return (
    <main className="flex flex-col gap-48 tablet:gap-96">
      <header className="animate-rise flex flex-col gap-24">
        <h1 className="type-display">
          What is <Brand />?
        </h1>
        <p className="type-body-lg max-w-intro text-secondary">
          <Brand /> is an AI voice cloner. Record up to a minute of your voice, type a sentence, and
          hear it back in your own voice. Here is how it works, and how well. [fill] means we have
          not measured or confirmed it yet.
        </p>
      </header>

      <Section number="01" chip="Problem & users" title="Edit narration like you edit text">
        <Grid cols={3}>
          <Card tint="highlight" overline="Example user" title="Bu Rina, 38, lecturer">
            <p>“I only changed one number on a slide, but I had to re-record 10 minutes.”</p>
          </Card>
          <Card title="The fix">
            <p>
              Record once, then retype a sentence instead of recording it again. Made for short
              fixes in English narration.
            </p>
          </Card>
          <Card title="Why deep learning">
            <p>
              It has to learn a voice from under a minute of speech, then say something that was
              never recorded.
            </p>
          </Card>
        </Grid>
      </Section>

      <Section number="02" chip="Data" title="What it learns from">
        <Grid cols={4}>
          <Stat value={fill(dataset.name)} label="read audiobooks, part used to be confirmed" />
          <Stat value={fill(dataset.hours, ' h')} label="total audio" />
          <Stat value={fill(dataset.speakers)} label="speakers" />
          <Stat value={fill(dataset.sample_rate_khz, ' kHz')} label="sample rate" />
        </Grid>
        <Card title="Preparation">
          <FlowRow
            blocks={[
              ['Clean', '[fill]', 'plain'],
              ['Convert', `${fill(dataset.sample_rate_khz)} kHz mono`, 'plain'],
              ['Spectrogram', `${fill(model.mel_bins)} bands, log scale`, 'plain'],
              ['Normalize', 'each band', 'plain'],
              ['Cut', '2-second pieces', 'plain'],
            ]}
          />
        </Card>
        <Disclosure
          title="More about the data"
          note="Split, distribution, quality, bias and limits"
        >
          <Grid cols={3}>
            <Shares name="Train / val / test split" shares={dataset.split} />
            <Shares name="Gender" shares={dataset.gender} />
            <Shares name="Accent" shares={dataset.accent} />
          </Grid>
          <DataTable
            caption="More about the data"
            columns={['Question', 'Answer']}
            rows={rows([
              ['Target', 'The recording’s own spectrogram, so no written labels are needed'],
              ['Clip length', `${fill(dataset.clip_min_s)} to ${fill(dataset.clip_max_s)} s`],
              ['Test speakers kept out of training?', '[fill]'],
              ['Quality, missing or broken files', '[fill]'],
              ['Bias', 'English audiobook readers. Indonesian accents are likely rare'],
              [
                'Limits',
                'Reading a book is not like lecturing, and laptop microphones are noisier',
              ],
            ])}
          />
        </Disclosure>
      </Section>

      <Section number="03" chip="Model" title="How it copies a voice">
        <Card>
          <p className="max-w-intro">
            Our model changes one voice into another. It cannot read text, so a ready-made model
            says the sentence first. Green parts are ours, gray parts are ready-made.
          </p>
          <FlowRow
            blocks={[
              ['Your recording', '30 s – 1 min', 'plain'],
              ['ECAPA', 'listens to the voice', 'frozen'],
              ['Voice embedding', fill(model.embedding_dim, ' numbers'), 'data'],
            ]}
          />
          <FlowRow
            blocks={[
              ['Text', 'English', 'plain'],
              ['Kokoro', 'says the text', 'frozen'],
              ['XLS-R + pitch', 'what is said', 'frozen'],
              ['Our generator', 'adds your voice', 'ours'],
              ['Spectrogram', fill(model.mel_bins, ' bands'), 'data'],
              ['HiFi-GAN', 'makes sound', 'frozen'],
              ['Audio', '.wav', 'plain'],
            ]}
          />
        </Card>
        <Disclosure title="Inside our model" note="Layers and activation functions">
          <DataTable
            caption="Inside our model"
            columns={['Part', 'How it works', 'Parameters']}
            rows={rows([
              [
                'Generator',
                'Eight dilated convolution blocks. AdaIN layers add the voice embedding in each one. GELU and GLU activations',
                fill(model.params_generator_m, ' M'),
              ],
              [
                'Discriminator',
                'Training only. Tells real spectrograms from generated ones, to avoid blurry sound',
                fill(model.params_discriminator_m, ' M'),
              ],
            ])}
          />
        </Disclosure>
        <Disclosure
          title="Training settings"
          note="Loss, optimizer, learning rate, batch size, length"
        >
          <DataTable
            caption="Training settings"
            columns={['Setting', 'Value']}
            rows={rows([
              ['Framework', fill(model.framework)],
              [
                'Loss (weight)',
                '[fill]. The earlier run used: mel (10), cepstral (5), voice (3, stage 2 only), change over time (2), feature matching (2), contour (1.5), frequency band (1), voiced or not (0.5), adversarial (0.125)',
              ],
              ['Optimizer', fill(model.optimizer)],
              ['Learning rate', fill(model.learning_rate)],
              ['Batch size', fill(model.batch_size)],
              ['Training length', fill(model.epochs)],
              ['Random seed', fill(model.seed)],
              ['Why these settings', fill(model.why_settings)],
            ])}
          />
        </Disclosure>
        <Disclosure
          title="Ready-made models"
          note="What they learned, why we use them and their limits. None are fine-tuned"
        >
          <DataTable
            caption="Ready-made models"
            columns={['Model', 'What it learned', 'Why we use it', 'Limit']}
            rows={rows([
              [
                'Kokoro-82M',
                'To read text aloud',
                'Says the typed text',
                'Its rhythm and accent stay in the result',
              ],
              [
                'XLS-R 300M',
                'To predict hidden parts of speech, from many languages',
                'Layer 15 captures what is said',
                'Can keep some of the first voice',
              ],
              [
                'HiFi-GAN',
                'To turn spectrograms into audio, from LibriTTS',
                'Makes the final sound',
                'Cannot repair a bad spectrogram',
              ],
              [
                'ECAPA-TDNN',
                'To recognize speakers, from VoxCeleb',
                'Turns your recording into 192 numbers for our generator',
                'Keeps who is speaking, not how they say it',
              ],
              [
                'ResNet speaker model',
                'To recognize speakers, from VoxCeleb',
                'Scores how alike two voices are. Not used in training, so it is a fair judge',
                'A score, not a human opinion',
              ],
              [
                'Qwen3-TTS 0.6B',
                'To read text aloud in the voice of a short recording',
                'The app’s default for now',
                'Not trained by us, and slower than kNN-VC',
              ],
              [
                'Whisper base.en',
                'To write down English speech',
                'Tells Qwen3-TTS what you said in your recording',
                'Can mishear a word',
              ],
              [
                'kNN-VC',
                'WavLM learned to predict hidden parts of speech. kNN-VC swaps its features for the closest ones in your recording',
                'Our comparison',
                'Not trained by us, and weaker with little speech',
              ],
            ])}
          />
        </Disclosure>
      </Section>

      <Section number="04" chip="Experiments" title="What we tried">
        <p>We change one thing at a time, to see what makes the result sound more like the user.</p>
        <DataTable
          caption="Experiments"
          columns={['Run', 'What changes', 'SECS ↑', 'MCD ↓', 'Val loss ↓', 'Train time']}
          rows={rows([
            ...data.runs.map((r) => [
              r.run,
              r.change,
              fill(r.secs),
              fill(r.val_mcd, ' dB'),
              r.val_loss === null ? '[fill]' : Number(r.val_loss).toFixed(3),
              fill(r.train_min, ' min'),
            ]),
            ...data.experiments.map((e) =>
              [e.run, e.change, e.secs, e.mcd, e.val_loss, e.train_time].map((v) => fill(v)),
            ),
          ])}
        />
        <Disclosure title="How to read the scores" note="SECS, MCD and where the numbers come from">
          <Bullets
            items={[
              'SECS: how alike two voices are, scored by a model we did not train with. Higher is better. From 15 test pairs.',
              'MCD: how far the sound is from the real recording. Lower is better. Measured when rebuilding a recording, not when changing its voice.',
              'MCD in the app is a different test: the model reads the last seconds of your sample without having heard them, and we compare that with the real ones. Do not compare it with the MCD on this page.',
              'Stages 1 and 2 show the last epoch, which was also the best one.',
            ]}
          />
        </Disclosure>
      </Section>

      <Section number="05" chip="Analysis" title="What we found">
        <Card tint="highlight" title="Our models do not copy the voice yet">
          <p className="max-w-intro">
            Echo 1 scores 0.26 for the target voice and 0.33 for the voice we started from. Echo 2
            is about the same: 0.25 and 0.34. Two real clips of one person score 0.64. Our earlier
            run scored 0.98 with the encoder it was trained with, but only 0.35 here, so we only
            trust a separate judge.
          </p>
        </Card>
        <DataTable
          caption="Our models compared with a ready-made one, scored by a separate speaker model on 15 test pairs"
          columns={['Audio', 'Like the target ↑', 'Like the original ↓', 'Closer to target']}
          rows={rows(data.judge.map((j) => [j.audio, j.target, j.source, j.closer]))}
        />
        <p>
          The charts and findings below are from our earlier run, stages 1 and 2. Training logs of
          echo 1 and echo 2: [fill]
        </p>
        <Grid cols={2}>
          {data.curves.series.slice(0, 2).map((c) => (
            <Curve key={c.name} {...c} />
          ))}
        </Grid>
        <Grid cols={3}>
          <Card title="Overfitting">
            <p>No sign of it. Validation loss was lowest in the last epoch of both stages.</p>
          </Card>
          <Card title="Effect of stage 2">
            <p>
              Almost none. MCD stayed at 2.91 dB. Losses jump when it starts (dashed line), then
              recover.
            </p>
          </Card>
          <Card title="Trade-off">
            <p>
              kNN-VC copies voices better, but needs WavLM, a far larger model. Ours has only
              2&nbsp;M parameters.
            </p>
          </Card>
        </Grid>
        <Disclosure
          title="More training curves"
          note="Training and validation metrics, and stability"
        >
          <Grid cols={2}>
            {data.curves.series.slice(2).map((c) => (
              <Curve key={c.name} {...c} />
            ))}
          </Grid>
          <p className="max-w-intro">
            Training did not collapse. But in stage 1 the discriminator’s loss fell from 0.38 to
            0.08, so it was winning, which can leave the generator with less to learn from. Each
            chart has its own scale, so compare shapes, not heights.
          </p>
        </Disclosure>
        <Disclosure
          title="Error analysis"
          note="Earlier run. Failures group by voice: two of the six target speakers failed every time"
        >
          <DataTable
            caption="Error analysis by target speaker"
            columns={['Target speaker', 'Closer to target', 'Average margin ↑', 'MCD ↓']}
            rows={rows(
              data.errors.map((e) => [
                e.speaker,
                `${e.closer} of ${e.pairs}`,
                e.margin.toFixed(2),
                `${e.mcd.toFixed(2)} dB`,
              ]),
            )}
          />
          <p className="max-w-intro">
            Scored by WavLM. Above 0 means closer to the target than to the original voice. MCD is
            similar for everyone, so it does not show the problem. With 15 pairs, this is a hint,
            not proof.
          </p>
          <DataTable
            caption="Mistakes to count by listening"
            columns={['Mistakes to count by listening', 'What it sounds like', 'How often']}
            rows={rows(data.failures.map((f) => [f.name, f.detail, fill(f.percent, '%')]))}
          />
        </Disclosure>
      </Section>

      <Section number="06" chip="Real-world fit" title="Is it ready to use?">
        <Card tint="highlight" title="Not with our own model yet">
          <p className="max-w-intro">
            The app works from start to finish, but our model does not sound enough like the user.
            For now the app uses Qwen3-TTS, a ready-made model, by default. You can also pick
            kNN-VC, or our own echo 1 and echo 2, from the list.
          </p>
        </Card>
        <Grid cols={4}>
          <Stat value={fill(real.seconds_per_sentence, ' s')} label="time per sentence" />
          <Stat value={fill(real.rtf)} label="real-time factor, under 1 is fast" />
          <Stat value={fill(real.peak_vram_gb, ' GB')} label="peak GPU memory" />
          <Stat
            value={fill(real.model_size_mb, ' MB')}
            label="our model, without ready-made parts"
          />
        </Grid>
        <Grid cols={2}>
          <Card title="Limits">
            <Bullets
              items={[
                'Our model does not copy every voice.',
                'English only.',
                'Rhythm and accent come from the ready-made speech.',
              ]}
            />
          </Card>
          <Card title="More users">
            <Bullets
              items={[
                'New voices need no training.',
                'One GPU makes one sentence at a time, so others wait in a queue.',
                'More users would need more GPUs.',
              ]}
            />
          </Card>
        </Grid>
        <Disclosure title="Robustness" note="Short samples, noise, phone microphone, GPU vs CPU">
          <DataTable
            caption="Robustness"
            columns={['Sample condition', 'SECS ↑', 'MCD ↓', 'Verdict']}
            rows={rows(
              real.robustness.map((r) => [r.condition, fill(r.secs), fill(r.mcd), fill(r.verdict)]),
            )}
          />
        </Disclosure>
        <Disclosure
          title="User testing"
          note="Plan: lecturers fix one sentence of their own narration"
        >
          <DataTable
            caption="User testing"
            columns={['What we look at', 'Result']}
            rows={rows([
              ['People who tested it', fill(real.user_testing.testers)],
              ['Finished without help', fill(real.user_testing.finished_alone)],
              ['Average rating (1 to 3)', fill(real.user_testing.average_rating)],
              ['Main feedback', fill(real.user_testing.main_feedback)],
            ])}
          />
        </Disclosure>
      </Section>

      <Section number="07" chip="App" title="How the app works">
        <Card>
          <FlowRow
            blocks={[
              ['Your input', 'recording + text', 'plain'],
              ['Checks', 'length, noise, file type', 'plain'],
              ['Queue', 'one at a time', 'plain'],
              ['Voice model', 'runs on the GPU', 'ours'],
              ['Result', 'audio + scores', 'data'],
              ['You', 'listen, download, rate', 'plain'],
            ]}
          />
          <TextLink to="/#try">Try it →</TextLink>
        </Card>
        <Disclosure title="Built with" note="Software and hardware">
          <DataTable
            caption="Built with"
            columns={['Part', 'Technology']}
            rows={rows([
              ['Web app', 'React, TypeScript, Vite, Tailwind CSS'],
              ['Server', 'Python 3.12, FastAPI, SQLite'],
              ['Models', 'PyTorch, Transformers, SpeechBrain'],
              ['Runs on', 'RTX 4060 with 8 GB of memory'],
              ['Trained on', 'Google Colab. GPU: [fill]'],
            ])}
          />
        </Disclosure>
      </Section>

      <Section number="08" chip="AI usage" title="Using AI responsibly">
        <Grid cols={3}>
          <Card title="Your voice">
            <p>
              Only use a voice with permission. We delete samples after processing, never train on
              them, and label every result as AI-generated.
            </p>
          </Card>
          <Card title="AI mistakes we found">
            <p>[fill]</p>
          </Card>
          <Card title="What we decided ourselves">
            <p>[fill]</p>
          </Card>
        </Grid>
        <Disclosure
          title="How we used AI tools"
          note="Which tools, what for, and how we checked them"
        >
          <DataTable
            caption="How we used AI tools"
            columns={['Tool', 'What for', 'How we checked it']}
            rows={rows([
              ['Claude', 'Ideas, case study, planning', 'Chose the case study ourselves'],
              [
                'Claude + Figma',
                'Design system and screens',
                'Picked the fonts and colors ourselves',
              ],
              ['Claude Code', 'Code for the web app and server', '[fill]'],
              ['Claude Code', 'Rebuilding missing model code from saved weights', '[fill]'],
              ['Claude Code', 'Reading training logs and drafting this page', '[fill]'],
            ])}
          />
          <ProjectLink name="AI usage log" />
        </Disclosure>
      </Section>

      <Section number="09" chip="Conclusion" title="What we learned">
        <Grid cols={3}>
          <Card title="Main lesson">
            <p>Good training scores did not mean a good voice copy. Always use a separate judge.</p>
          </Card>
          <Card title="Best so far">
            <p>Qwen3-TTS, which is ready-made. Our own best model after the next runs: [fill]</p>
          </Card>
          <Card title="Next">
            <p>
              Make the generator follow the voice more closely, finish the experiments, and test
              with noise and real lecturers.
            </p>
          </Card>
        </Grid>
      </Section>

      <Section number="10" chip="Team" title="Who made it">
        <ul className={`grid gap-24 tablet:grid-cols-2 desktop:grid-cols-5 ${fillRow}`}>
          {data.team.map((member) => (
            <li key={member.role} className="flex">
              <Card className="w-full" title={member.name ?? '[Name]'}>
                <p className="type-body-sm text-secondary">{member.role}</p>
              </Card>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-24 pt-8">
          <ProjectLink name="GitHub repository" />
          <ProjectLink name="Technical report (PDF)" />
          <ProjectLink name="Demo video" />
        </div>
      </Section>
    </main>
  );
}
