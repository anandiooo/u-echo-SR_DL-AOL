import { useCallback, useEffect, useRef, useState } from 'react';
import { AppError } from './errors';

interface Active {
  recorder: MediaRecorder;
  stream: MediaStream;
  context: AudioContext;
  timer: ReturnType<typeof setInterval>;
}

/** Microphone recording with a live analyser. Stops by itself at `maxSeconds`. */
export function useRecorder(maxSeconds: number, onDone: (audio: Blob) => void) {
  const active = useRef<Active | null>(null);
  const starting = useRef(false);
  const mounted = useRef(true);
  const done = useRef(onDone);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    done.current = onDone;
  });

  const release = useCallback(() => {
    const a = active.current;
    if (!a) return;
    active.current = null;
    clearInterval(a.timer);
    a.stream.getTracks().forEach((t) => t.stop());
    void a.context.close();
    setAnalyser(null);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (active.current) active.current.recorder.onstop = null;
      release();
    };
  }, [release]);

  const stop = useCallback(() => {
    const recorder = active.current?.recorder;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }, []);

  /** Gives the microphone stream, so something else can listen too. */
  const start = useCallback(async (): Promise<MediaStream | undefined> => {
    if (active.current || starting.current) return;
    // Browsers hide the microphone on plain HTTP, so no permission setting can help there.
    if (!window.isSecureContext) {
      throw new AppError(
        'mic_blocked',
        'Recording needs a secure (https) address. Open echo over https, or upload a recording instead.',
        'Choose a file',
      );
    }
    starting.current = true;
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      const context = new AudioContext();
      const node = context.createAnalyser();
      node.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(node);

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        release();
        done.current(new Blob(chunks, { type: recorder.mimeType }));
      };
      recorder.start();
      const startedAt = performance.now();
      const timer = setInterval(() => {
        const elapsed = (performance.now() - startedAt) / 1000;
        setSeconds(Math.min(elapsed, maxSeconds));
        if (elapsed >= maxSeconds) stop();
      }, 100);
      active.current = { recorder, stream, context, timer };
      setSeconds(0);
      setAnalyser(node);
      return stream;
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      throw new AppError(
        'mic_blocked',
        'Allow microphone access in your browser, or upload a recording instead.',
        'Choose a file',
      );
    } finally {
      starting.current = false;
    }
  }, [maxSeconds, release, stop]);

  return { recording: analyser !== null, analyser, seconds, start, stop };
}
