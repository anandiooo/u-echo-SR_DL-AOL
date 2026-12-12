import { useCallback, useEffect, useRef, useState } from 'react';

/** Only one recording plays at a time. */
let current: HTMLAudioElement | null = null;

/** Plays one audio URL and reports real playback progress. */
export function usePlayer(url: string | undefined) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    setPlaying(false);
    setProgress(1);
    if (!url) return;
    const el = new Audio(url);
    audio.current = el;
    let frame = 0;
    const tick = () => {
      // Recorded WebM files report an infinite duration until fully read.
      if (Number.isFinite(el.duration)) setProgress(el.currentTime / el.duration);
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      setPlaying(false);
    };
    el.onplay = () => {
      if (current !== el) current?.pause();
      current = el;
      setPlaying(true);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    };
    el.onpause = stop;
    el.onerror = stop;
    el.onended = () => {
      stop();
      setProgress(1);
    };
    return () => {
      el.onplay = el.onpause = el.onerror = el.onended = null;
      cancelAnimationFrame(frame);
      el.pause();
      audio.current = null;
    };
  }, [url]);

  const toggle = useCallback(() => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => setPlaying(false));
    else el.pause();
  }, []);

  return { playing, progress, toggle };
}
