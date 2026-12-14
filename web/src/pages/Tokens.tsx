// Developer reference. Compare with the Figma design system frame (node 13:51).
const colors = [
  'bg-page',
  'bg-surface',
  'bg-muted',
  'bg-highlight',
  'bg-warm',
  'bg-inverse',
  'border-default',
  'text-primary',
  'text-secondary',
  'text-accent',
  'text-link',
  'text-on-primary',
  'text-on-dark',
  'text-secondary-on-dark',
  'text-highlight-on-dark',
  'action-primary',
  'action-primary-pressed',
  'action-strong',
  'wave-original',
  'wave-ai',
  'wave-pending',
  'status-success-text',
  'status-success-bg',
  'status-error-text',
  'status-error-bg',
  'status-recording',
];
const type: [string, string][] = [
  ['type-display', 'Hear yourself say anything.'],
  ['type-heading-1', 'Your voice is ready.'],
  ['type-heading-2', 'Two steps. That’s it.'],
  ['type-heading-3', 'Lend us your voice'],
  ['type-quote', '“Good morning everyone…”'],
  ['type-body-lg', 'echo learns your voice from a short sample of speech.'],
  ['type-body', 'Read the sentence above out loud.'],
  ['type-body-sm', '20 to 90 seconds · or drop an audio file'],
  ['type-label', 'Record my voice'],
  ['type-label-sm', 'Upload'],
  ['type-chip', 'Sounds clear'],
  ['type-overline', 'RUBRIC · MODEL'],
];
const spaces = [4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96];

export default function Tokens() {
  return (
    <main className="flex flex-col gap-64">
      <h1 className="type-display">Tokens</h1>
      <section className="flex flex-col gap-24">
        <h2 className="type-heading-2">Color</h2>
        <div className="grid grid-cols-2 gap-16 tablet:grid-cols-4">
          {colors.map((c) => (
            <div key={c} className="type-label-sm flex flex-col gap-8">
              <div className="h-64 rounded-md border" style={{ background: `var(--color-${c})` }} />
              {c}
            </div>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-24">
        <h2 className="type-heading-2">Typography</h2>
        {type.map(([name, sample]) => (
          <div key={name} className="flex flex-col gap-4">
            <span className="type-label-sm text-secondary">{name}</span>
            <span className={name}>{sample}</span>
          </div>
        ))}
      </section>
      <section className="flex flex-col gap-24">
        <h2 className="type-heading-2">Spacing, radius and shadow</h2>
        <div className="flex flex-wrap items-end gap-16">
          {spaces.map((s) => (
            <div key={s} className="type-label-sm flex flex-col items-center gap-8">
              <div
                className="bg-action-primary"
                style={{ width: `var(--space-${s})`, height: `var(--space-${s})` }}
              />
              {s}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-16">
          {['sm', 'md', 'lg', 'xl', 'full'].map((r) => (
            <div key={r} className="type-label-sm flex flex-col items-center gap-8">
              <div className="h-64 w-96 bg-muted" style={{ borderRadius: `var(--radius-${r})` }} />
              {r}
            </div>
          ))}
          <div className="rounded-lg bg-surface p-24 shadow-sm">shadow-sm</div>
          <div className="rounded-xl bg-inverse p-24 text-on-dark shadow-lg">shadow-lg</div>
        </div>
      </section>
    </main>
  );
}
