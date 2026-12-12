import { useEffect, useRef } from 'react';
import { resamplePeaks } from '../lib/audio';

type WaveColor = 'wave-original' | 'wave-ai' | 'status-recording';

const bars = { small: [4, 3], medium: [4, 4], large: [4, 4], wide: [7, 4] } as const;
const heights = {
  small: 'h-wave-sm',
  medium: 'h-wave-md',
  large: 'h-wave-lg',
  wide: 'h-wave-wide',
};
const LATER_OPACITY = 0.22;

interface WaveformProps {
  /** Peaks between 0 and 1, a live analyser while recording, or null for a dashed placeholder. */
  source: Float32Array | AnalyserNode | null;
  color: WaveColor;
  size?: keyof typeof bars;
  /** 0–1. Bars after this point are faded, or use `rest` when it is set. */
  progress?: number;
  rest?: WaveColor;
  /** Text alternative. Leave out when a nearby label already says it. */
  label?: string;
  className?: string;
}

export function Waveform({
  source,
  color,
  size = 'medium',
  progress = 1,
  rest,
  label,
  className = '',
}: WaveformProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const [barWidth, gap] = bars[size];
    const css = getComputedStyle(canvas);
    const active = css.getPropertyValue(`--color-${color}`);
    const later = css.getPropertyValue(`--color-${rest ?? color}`);

    const clear = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.scale(ratio, ratio);
      return [w, h];
    };
    const draw = (peaks: ArrayLike<number>, capacity: number) => {
      const [w, h] = clear();
      const used = capacity * (barWidth + gap) - gap;
      const left = Math.max(0, (w - used) / 2);
      for (let i = 0; i < peaks.length; i++) {
        const barHeight = Math.max(barWidth, Math.min(1, peaks[i]) * h);
        const reached = (i + 0.5) / peaks.length <= progress;
        ctx.fillStyle = reached ? active : later;
        ctx.globalAlpha = reached || rest ? 1 : LATER_OPACITY;
        ctx.beginPath();
        ctx.roundRect(
          left + i * (barWidth + gap),
          (h - barHeight) / 2,
          barWidth,
          barHeight,
          barWidth / 2,
        );
        ctx.fill();
      }
    };
    const capacity = () => Math.max(1, Math.floor((canvas.clientWidth + gap) / (barWidth + gap)));

    if (source === null || source instanceof Float32Array) {
      const render = () => {
        if (source) {
          const peaks = resamplePeaks(source, Math.min(source.length, capacity()));
          draw(peaks, peaks.length);
          return;
        }
        const [w, h] = clear();
        ctx.strokeStyle = active;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 2;
        ctx.setLineDash([barWidth, gap]);
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
      };
      const observer = new ResizeObserver(render);
      observer.observe(canvas);
      return () => observer.disconnect();
    }

    const samples = new Float32Array(source.fftSize);
    const history: number[] = [];
    // Reduced motion: still show that the mic hears you, but once a second instead of scrolling.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setInterval(
      () => {
        source.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
        history.push(rms * 5);
        const max = capacity();
        while (history.length > max) history.shift();
        draw(history, max);
      },
      reduced ? 1000 : 80,
    );
    return () => clearInterval(timer);
  }, [source, color, size, progress, rest]);

  return (
    <canvas
      key={source ? 'wave' : 'empty'}
      ref={ref}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`animate-wave block w-full min-w-0 transition-opacity ${heights[size]} ${className}`}
    />
  );
}
