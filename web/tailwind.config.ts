import type { Config } from 'tailwindcss';

const tokens = (prefix: string, names: string[]) =>
  Object.fromEntries(names.map((n) => [n, `var(--${prefix}-${n})`]));

const steps = ['4', '8', '12', '16', '24', '32', '40', '48', '64', '80', '96'];

// Theme keys are replaced, not extended, so off-scale values do not compile.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { tablet: '768px', desktop: '1100px' },
    spacing: { 0: '0', px: '1px', ...tokens('space', steps) },
    borderRadius: { none: '0', ...tokens('radius', ['sm', 'md', 'lg', 'xl', 'full']) },
    boxShadow: { none: 'none', ...tokens('shadow', ['sm', 'lg']) },
    fontFamily: { serif: 'var(--font-serif)', sans: 'var(--font-sans)' },
    colors: { transparent: 'transparent', current: 'currentColor' },
    backgroundColor: {
      transparent: 'transparent',
      current: 'currentColor',
      ...tokens('color-bg', ['page', 'surface', 'muted', 'highlight', 'warm', 'inverse']),
      border: 'var(--color-border-default)',
      action: tokens('color-action', ['primary', 'primary-pressed', 'strong']),
      wave: tokens('color-wave', ['original', 'ai', 'pending']),
      status: tokens('color-status', ['success-bg', 'error-bg', 'recording']),
    },
    textColor: {
      current: 'currentColor',
      ...tokens('color-text', [
        'primary',
        'secondary',
        'accent',
        'on-primary',
        'on-dark',
        'secondary-on-dark',
        'highlight-on-dark',
      ]),
      status: tokens('color-status', ['success-text', 'error-text']),
    },
    borderColor: {
      DEFAULT: 'var(--color-border-default)',
      ink: 'var(--color-text-primary)',
      accent: 'var(--color-action-primary)',
      error: 'var(--color-status-error-bg)',
    },
    extend: {
      borderWidth: { strong: '1.5px', ring: '6px' },
      opacity: { locked: '0.55', faded: '0.35' },
      width: tokens('size', ['icon-sm', 'icon-md', 'icon-lg', 'badge', 'play-sm', 'play-lg']),
      height: tokens('size', [
        'icon-sm',
        'icon-md',
        'icon-lg',
        'badge',
        'play-sm',
        'play-lg',
        'wave-sm',
        'wave-md',
        'wave-lg',
      ]),
      minHeight: tokens('size', ['textarea', 'step-card']),
      maxWidth: tokens('size', ['content', 'focus']),
    },
  },
} satisfies Config;
