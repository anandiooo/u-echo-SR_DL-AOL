import { Brand } from '../components/Brand';
import { Waveform } from '../components/Waveform';
import { useSession } from '../lib/session';
import type { Job, StageName } from '../lib/types';

const stages: [StageName, string][] = [
  ['listening', 'Listening to your sample'],
  ['fingerprint', 'Capturing your voice fingerprint'],
  ['writing', 'Writing new speech'],
  ['sound', 'Turning it into sound'],
];

function message(job: Job | null) {
  if (job?.status === 'queued') return 'Waiting for our turn on the GPU.';
  if (job && !job.stages.length) return 'Loading the model. The first run takes longer.';
  return (
    <>
      <Brand /> isn’t real-time — the model is doing real work.
    </>
  );
}

export function Generating({ job }: { job: Job | null }) {
  const { voice } = useSession();
  const progress = job?.progress ?? 0;
  return (
    <div className="flex flex-col gap-16 pt-24">
      <div className="flex flex-col gap-24 rounded-lg bg-inverse p-16 text-on-dark tablet:p-24">
        <div
          role="progressbar"
          aria-label="Making your audio"
          aria-valuenow={Math.round(progress * 100)}
          className="animate-breathe"
        >
          <Waveform
            source={voice?.peaks ?? null}
            color="wave-ai"
            rest="wave-original"
            size="wide"
            progress={progress}
          />
        </div>
        <ol className="flex flex-col gap-12">
          {stages.map(([name, title]) => {
            const timing = job?.stages.find((s) => s.name === name);
            const active = job?.stage === name;
            return (
              <li key={name} className="type-body-sm flex items-center gap-12">
                <span
                  className={`h-dot w-dot shrink-0 rounded-full transition-colors ${active ? 'animate-pulse bg-wave-ai' : 'bg-wave-original'}`}
                />
                <span className={`flex-1 ${timing ? '' : 'text-secondary-on-dark'}`}>{title}</span>
                <span
                  className={`type-label-sm tabular-nums ${active ? 'text-highlight-on-dark' : 'text-secondary-on-dark'}`}
                >
                  {timing ? `${timing.seconds.toFixed(1)} s${active ? '…' : ''}` : '—'}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <p role="status" className="type-body-sm text-secondary">
        {message(job)}
      </p>
    </div>
  );
}
