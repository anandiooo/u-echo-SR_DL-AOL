const tones = {
  primary: 'bg-action-primary text-on-dark',
  strong: 'bg-action-strong text-on-dark',
  original: 'bg-wave-original text-primary',
  ai: 'bg-wave-ai text-primary',
};

interface PlayButtonProps {
  'aria-label': string;
  size?: 'small' | 'large';
  tone?: keyof typeof tones;
  playing?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

export function PlayButton({
  size = 'small',
  tone = 'primary',
  playing = false,
  ...rest
}: PlayButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      aria-pressed={playing}
      className={`motion-grow shrink-0 rounded-full disabled:cursor-not-allowed disabled:opacity-locked ${tones[tone]} ${
        size === 'large' ? 'h-play-lg w-play-lg' : 'h-play-sm w-play-sm'
      }`}
    >
      <svg viewBox="0 0 64 64" fill="currentColor" aria-hidden className="h-full w-full">
        {playing ? (
          <path d="M23 21h6v22h-6zM35 21h6v22h-6z" />
        ) : (
          <path d="M43.52 32 26.24 41.9766V22.0234L43.52 32Z" />
        )}
      </svg>
    </button>
  );
}
