import texture from '../assets/brand-texture.svg';
import clock from '../assets/icon-clock.svg';
import shield from '../assets/icon-shield.svg';
import spark from '../assets/icon-spark.svg';
import { Brand } from '../components/Brand';
import { Chip } from '../components/Chip';
import { TextLink } from '../components/TextLink';
import { StudioCard } from '../studio/StudioCard';

const facts = ['30 s – 1 min sample', 'English only', 'Sample deleted after use'];

const goodToKnow = [
  {
    icon: clock,
    title: 'Why 30 seconds?',
    body: 'More speech gives the model more of your voice to learn from, so the result sounds more like you.',
  },
  {
    icon: shield,
    title: 'Is my voice safe?',
    body: 'Your sample is deleted after processing, and every result is labeled as AI-generated audio.',
  },
  {
    icon: spark,
    title: 'How does it work?',
    // Figma says "our trained generator". Change this back when the default model is ours.
    body: 'The model learns how you sound from your sample, then speaks your text in that voice.',
    link: true,
  },
];

export default function Home() {
  return (
    <main className="flex flex-col items-center gap-48 tablet:gap-96">
      <img src={texture} alt="" className="brand-texture animate-fade pointer-events-none" />
      <div className="flex w-full flex-col items-center gap-48 tablet:gap-64">
        <header className="flex max-w-studio flex-col items-center gap-24 text-center">
          <h1 className="animate-rise type-display">
            Hear yourself
            <br />
            say <em className="text-accent">anything</em>.
          </h1>
          <p className="animate-rise-2 type-body-lg max-w-intro text-secondary">
            <Brand /> is an AI voice cloner. Record 30 seconds to 1 minute of your voice, then hear
            it read any English text — in your own voice.{' '}
            <TextLink to="/about" inline>
              Learn more
            </TextLink>
          </p>
          <p className="animate-rise-2 max-w-intro text-secondary">
            Don’t want to type? Explain your topic out loud, and the{' '}
            <TextLink to="/transcribe" inline>
              live transcript
            </TextLink>{' '}
            writes it down while you talk.
          </p>
          <div className="animate-rise-3 flex flex-wrap justify-center gap-8">
            {facts.map((fact) => (
              <Chip key={fact}>{fact}</Chip>
            ))}
          </div>
        </header>
        <StudioCard />
      </div>
      <section aria-labelledby="good" className="reveal flex w-full max-w-studio flex-col gap-32">
        <h2 id="good" className="type-heading-2">
          Good to know
        </h2>
        <ul className="grid gap-40 tablet:grid-cols-3 tablet:gap-24">
          {goodToKnow.map((item) => (
            <li key={item.title} className="flex flex-col gap-4">
              <span className="mb-12 flex h-circle w-circle items-center justify-center rounded-full border bg-surface">
                <img src={item.icon} alt="" />
              </span>
              <h3 className="type-label">{item.title}</h3>
              <p className="type-body-sm text-secondary">{item.body}</p>
              {item.link && (
                <div className="pt-8">
                  <TextLink to="/about">
                    What is <Brand />? →
                  </TextLink>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
