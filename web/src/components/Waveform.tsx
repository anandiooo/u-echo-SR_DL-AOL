import { useEffect, useRef } from 'react';
import { resamplePeaks } from '../lib/audio';

type WaveColor = 'wave-original' | 'wave-ai' | 'status-recording';

const bars = { small: [4, 3], medium: [5, 4], large: [6, 5] } as const;
const heights = { small: 'h-wave-sm', medium: 'h-wave-md', large: 'h-wave-lg' };

interface WaveformProps {
  /** Peaks between 0 and 1, or a live analyser while recording. */
  source: Float32Array | AnalyserNode;
  color: WaveColor;
  size?: keyof typeof bars;
  /** 0–1. Bars after this point use wave/pending. */
  progress?: number;
  /** Text alternative. Leave out when a nearby label already says it. */
  label?: string;
  className?: string;
}

export function Waveform({
  source,
  color,
  size = 'medium',
  progress = 1,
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
    const pending = css.getPropertyValue('--color-wave-pending');

    const draw = (peaks: ArrayLike<number>, capacity: number) => {
      const { clientWidth: w, clientHeight: h } = canvas;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.scale(ratio, ratio);
      const used = capacity * (barWidth + gap) - gap;
      const left = Math.max(0, (w - used) / 2);
      for (let i = 0; i < peaks.length; i++) {
        const barHeight = Math.max(barWidth, Math.min(1, peaks[i]) * h);
        ctx.fillStyle = (i + 0.5) / peaks.length <= progress ? active : pending;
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

    if (source instanceof Float32Array) {
      const render = () => {
        const peaks = resamplePeaks(source, Math.min(source.length, capacity()));
        draw(peaks, peaks.length);
      };
      const observer = new ResizeObserver(render);
      observer.observe(canvas);
      return () => observer.disconnect();
    }

    const samples = new Float32Array(source.fftSize);
    const history: number[] = [];
    const timer = setInterval(() => {
      source.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
      history.push(rms * 5);
      const max = capacity();
      while (history.length > max) history.shift();
      draw(history, max);
    }, 80);
    return () => clearInterval(timer);
  }, [source, color, size, progress]);

  return (
    <canvas
      ref={ref}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`block w-full min-w-0 ${heights[size]} ${className}`}
    />
  );
}
