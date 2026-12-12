import type { ReactNode } from 'react';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { DataTable } from '../components/DataTable';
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
    | 'loss'
    | 'optimizer'
    | 'learning_rate'
    | 'batch_size'
    | 'epochs'
    | 'params_trainable_m'
    | 'params_total_m',
    Value
  >;
  experiments: (Record<'change' | 'secs' | 'mcd' | 'val_loss' | 'train_time', Value> & {
    run: string;
    highlight?: boolean;
  })[];
  analysis: {
    loss_curve: { train: number[]; validation: number[] };
    best_epoch: number | null;
    fit: Value;
    best_model: Value;
    failures: { percent: Value; name: string; detail: string }[];
  };
  real_world: Record<'seconds_per_sentence' | 'rtf' | 'peak_vram_gb' | 'model_size_mb', Value> & {
    robustness: { condition: string; secs: Value; mcd: Value; verdict: Value }[];
  };
  team: { name: Value; role: string }[];
  links: Record<string, string | null>;
}

const data = json as unknown as Experiments;
const { dataset, model, analysis, real_world: real } = data;

const fill = (value: Value, unit = '') => `${value ?? '[fill]'}${unit}`;

const rubric = [
  ['20%', 'Data & experiments', '§02, §04'],
  ['20%', 'Model', '§03'],
  ['20%', 'Analysis', '§05'],
  ['15%', 'Real-world fit', '§06'],
  ['15%', 'App', 'Live demo'],
  ['10%', 'AI usage', '§07'],
];

interface SectionProps {
  number: string;
  chip: string;
  title: string;
  children: ReactNode;
}

const Section = ({ number, chip, title, children }: SectionProps) => (
  <section className="flex flex-col gap-24" aria-labelledby={`s${number}`}>
    <div className="flex items-center gap-12">
      <span className="type-label text-accent">{number}</span>
      <Chip>{chip}</Chip>
    </div>
    <h2 id={`s${number}`} className="type-heading-2">
      {title}
    </h2>
    {children}
  </section>
);

const gridCols = {
  2: 'desktop:grid-cols-2',
  3: 'tablet:grid-cols-2 desktop:grid-cols-3',
  4: 'tablet:grid-cols-2 desktop:grid-cols-4',
};

const Grid = ({ cols, children }: { cols: keyof typeof gridCols; children: ReactNode }) => (
  <div className={`grid gap-24 ${gridCols[cols]}`}>{children}</div>
);

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="flex list-inside list-disc flex-col gap-12">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

const Stat = ({ value, label }: { value: string; label: string }) => (
  <Card>
    <p className="type-heading-2 break-words text-accent">{value}</p>
    <p className="type-body-sm text-secondary">{label}</p>
  </Card>
);

/** The bar stays empty until every share is known, so it never implies data. */
function Shares({ name, shares }: { name: string; shares: Share }) {
  const entries = Object.entries(shares);
  const known = entries.every(([, v]) => v !== null);
  const colors = ['bg-action-primary', 'bg-muted', 'bg-action-strong'];
  return (
    <div className="flex flex-col gap-12">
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

function LossChart() {
  const { train, validation } = analysis.loss_curve;
  if (train.length < 2 || validation.length < 2) {
    return (
      <p className="flex min-h-textarea flex-1 items-center justify-center rounded-md bg-page p-24 text-center text-secondary">
        [fill] The loss curve appears here once the training logs are in.
      </p>
    );
  }
  const all = [...train, ...validation];
  const max = Math.max(...all);
  const min = Math.min(...all);
  const last = Math.max(train.length, validation.length) - 1;
  const x = (i: number) => (i / last) * 540;
  const points = (values: number[]) =>
    values.map((v, i) => `${x(i)},${200 - ((v - min) / (max - min || 1)) * 190}`).join(' ');
  const line = { fill: 'none', strokeWidth: 2 };
  return (
    <>
      <svg viewBox="0 0 540 205" role="img" aria-label="Train and validation loss per epoch">
        <path d="M0 0V204H540" fill="none" stroke="var(--color-border-default)" />
        {analysis.best_epoch !== null && (
          <path
            d={`M${x(analysis.best_epoch - 1)} 0V204`}
            stroke="var(--color-text-accent)"
            strokeDasharray="4 4"
          />
        )}
        <polyline points={points(train)} stroke="var(--color-text-primary)" {...line} />
        <polyline points={points(validation)} stroke="var(--color-text-accent)" {...line} />
      </svg>
      <p className="type-body-sm flex flex-wrap gap-24">
        <span>━ train</span>
        <span className="text-accent">━ validation</span>
        <span className="text-accent">┆ best checkpoint · epoch {fill(analysis.best_epoch)}</span>
      </p>
    </>
  );
}

function ProjectLink({ name }: { name: string }) {
  const url = data.links[name];
  return url ? (
    <a href={url} className="type-label-sm underline underline-offset-4">
      {name} →
    </a>
  ) : (
    <span className="type-label-sm text-secondary">{name} · [fill]</span>
  );
}

export default function About() {
  return (
    <main className="flex flex-col gap-64 tablet:gap-96">
      <header className="flex flex-col gap-24">
        <Chip variant="accent">About the model · Deep Learning (COMP6826001)</Chip>
        <h1 className="type-display">
          How echo learns <br className="hidden tablet:inline" />
          to sound like you.
        </h1>
        <p className="type-body-lg text-secondary">
          The problem, data, model, experiments and results behind echo. Values marked [fill] come
          from our training logs.
        </p>
        <Card title="Where each rubric item lives">
          <ul className="grid grid-cols-2 gap-12 tablet:grid-cols-3 desktop:grid-cols-6 desktop:gap-24">
            {rubric.map(([percent, name, where]) => (
              <li key={name} className="flex flex-col gap-4 rounded-md bg-page px-16 py-12">
                <span className="type-heading-3 text-accent">{percent}</span>
                <span className="type-label">{name}</span>
                <span className="type-body-sm text-secondary">{where}</span>
              </li>
            ))}
          </ul>
        </Card>
      </header>

      <Section
        number="01"
        chip="Rubric · Problem & users"
        title="Edit narration like you edit text"
      >
        <Grid cols={3}>
          <Card tint="highlight" overline="Persona" title="Bu Rina, 38">
            <p>Lecturer. Updates ~20 lecture videos every semester, no time for audio editing.</p>
            <p className="type-quote">
              “I only changed one number on a slide, but I had to re-record 10 minutes.”
            </p>
          </Card>
          <Card overline="Problem">
            <Bullets
              items={[
                'Audio can’t be edited — one changed number means re-recording the segment.',
                'So old videos stay outdated and sound inconsistent.',
              ]}
            />
          </Card>
          <Card overline="Why deep learning">
            <Bullets
              items={[
                'Copying a voice from 10 seconds needs a learned speaker embedding.',
                'Natural new speech needs a generative model.',
              ]}
            />
          </Card>
        </Grid>
      </Section>

      <Section number="02" chip="Rubric · Data & experiments 20%" title="The data">
        <Grid cols={4}>
          <Stat value={fill(dataset.name)} label="dataset" />
          <Stat value={fill(dataset.hours, ' h')} label="total audio" />
          <Stat value={fill(dataset.speakers)} label="speakers" />
          <Stat value={fill(dataset.sample_rate_khz, ' kHz')} label="sample rate" />
        </Grid>
        <Grid cols={2}>
          <Card title="Distribution">
            <Shares name="Gender" shares={dataset.gender} />
            <Shares name="Accent" shares={dataset.accent} />
          </Card>
          <Card title="Quality & preprocessing">
            <ol className="flex flex-col gap-12">
              {[
                'Remove clips with noise, music, or clipping (SNR filter)',
                `Resample to ${fill(dataset.sample_rate_khz)} kHz, mono, loudness-normalized`,
                `Trim silence, keep clips ${fill(dataset.clip_min_s)}–${fill(dataset.clip_max_s)} s`,
              ].map((step, i) => (
                <li key={step} className="flex items-center gap-12">
                  <span className="type-label-sm flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-muted">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </Card>
        </Grid>
        <Card>
          <Shares
            name="Train / val / test — split by speaker, so test voices are never seen in training"
            shares={dataset.split}
          />
        </Card>
      </Section>

      <Section number="03" chip="Rubric · Model 20%" title="The model">
        <Card title="Architecture">
          <FlowRow
            blocks={[
              ['Voice sample', '10–30 s', 'plain'],
              ['Speaker encoder', 'pretrained · frozen', 'frozen'],
              ['Voice embedding', fill(model.embedding_dim, '-d'), 'data'],
            ]}
          />
          <FlowRow
            blocks={[
              ['Text', 'English', 'plain'],
              ['Our generator', 'trained by us', 'ours'],
              ['Mel-spectrogram', fill(model.mel_bins, ' bins'), 'data'],
              ['Vocoder', 'pretrained · frozen', 'frozen'],
              ['Audio', '.wav', 'plain'],
            ]}
          />
        </Card>
        <DataTable
          caption="Training settings"
          columns={['Setting', 'Value']}
          rows={[
            ['Framework', fill(model.framework)],
            ['Loss', fill(model.loss)],
            ['Optimizer', fill(model.optimizer)],
            ['Learning rate', fill(model.learning_rate)],
            ['Batch size', fill(model.batch_size)],
            ['Epochs', fill(model.epochs)],
            [
              'Parameters',
              `${fill(model.params_trainable_m)} M trainable / ${fill(model.params_total_m)} M total`,
            ],
          ].map((cells) => ({ cells }))}
        />
      </Section>

      <Section number="04" chip="Rubric · Data & experiments 20%" title="Experiments">
        <DataTable
          caption="Experiment results"
          columns={['Run', 'What changed', 'SECS ↑', 'MCD ↓', 'Val loss', 'Train time']}
          rows={data.experiments.map((e) => ({
            highlight: e.highlight,
            cells: [
              e.run,
              ...[e.change, e.secs, e.mcd, e.val_loss, e.train_time].map((v) => fill(v)),
            ],
          }))}
        />
      </Section>

      <Section number="05" chip="Rubric · Analysis 20%" title="What the results tell us">
        <Grid cols={2}>
          <Card title="Train vs validation loss — Exp 2">
            <LossChart />
          </Card>
          <div className="flex flex-col gap-16">
            <Card title="Over- or underfitting?" body={fill(analysis.fit)} />
            <Card title="Which model is best, and why?" body={fill(analysis.best_model)} />
          </div>
        </Grid>
        <Card title="Error analysis — where it fails">
          <Grid cols={4}>
            {analysis.failures.map((f) => (
              <div key={f.name} className="flex flex-col gap-4 rounded-md bg-page p-16">
                <span className="type-heading-3 text-accent">{fill(f.percent, '%')}</span>
                <span className="type-label">{f.name}</span>
                <span className="type-body-sm text-secondary">{f.detail}</span>
              </div>
            ))}
          </Grid>
        </Card>
      </Section>

      <Section
        number="06"
        chip="Rubric · Real-world fit 15%"
        title="Does it work in the real world?"
      >
        <Grid cols={4}>
          <Stat value={fill(real.seconds_per_sentence, ' s')} label="avg. time per sentence" />
          <Stat value={fill(real.rtf)} label="real-time factor (RTF)" />
          <Stat value={fill(real.peak_vram_gb, ' GB')} label="peak VRAM, RTX 4060" />
          <Stat value={fill(real.model_size_mb, ' MB')} label="model size on disk" />
        </Grid>
        <h3 className="type-heading-3">Robustness</h3>
        <DataTable
          caption="Robustness by sample condition"
          columns={['Sample condition', 'SECS ↑', 'MCD ↓', 'Verdict']}
          rows={real.robustness.map((r) => ({
            cells: [r.condition, fill(r.secs), fill(r.mcd), fill(r.verdict)],
          }))}
        />
        <Card tint="highlight" title="Known limitations">
          <Bullets
            items={[
              `Not real-time: ~${fill(real.seconds_per_sentence)} s per sentence on a laptop GPU.`,
              'English only.',
              'Quality drops with noisy or very short samples (see table).',
            ]}
          />
        </Card>
      </Section>

      <Section number="07" chip="Rubric · AI usage 10%" title="Responsible AI & AI usage">
        <Grid cols={2}>
          <Card title="Using voices responsibly">
            <Bullets
              items={[
                'Consent: users read a verification sentence before cloning.',
                'Every output is labeled “AI-generated audio”.',
                'Samples are deleted after processing; nothing is used for training.',
              ]}
            />
          </Card>
          <Card title="How we used AI tools">
            <Bullets
              items={[
                'Brainstorming and PRD drafting — Claude',
                'Code assistance — Claude Code',
                'All experiment results were run and checked by us.',
              ]}
            />
            <ProjectLink name="AI usage log" />
          </Card>
        </Grid>
      </Section>

      <Section number="08" chip="Team" title="Team & links">
        <ul className="grid gap-24 tablet:grid-cols-2 desktop:grid-cols-5">
          {data.team.map((member) => (
            <li key={member.role} className="flex">
              <Card className="w-full" title={member.name ?? '[Name]'}>
                <p className="type-body-sm text-secondary">{member.role}</p>
              </Card>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-24">
          <ProjectLink name="GitHub repository" />
          <ProjectLink name="Technical report (PDF)" />
          <ProjectLink name="Demo video" />
        </div>
      </Section>
    </main>
  );
}
