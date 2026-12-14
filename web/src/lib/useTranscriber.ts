import { useCallback, useEffect, useRef, useState } from 'react';
import { socketUrl } from './api';
import { AppError, offlineError } from './errors';
import type { TranscriptMessage, TranscriptSummary } from './types';

export type TranscriberState = 'idle' | 'starting' | 'listening' | 'finishing';

interface Transcript {
  /** Finished sentences. */
  final: string[];
  /** The current sentence: words that are settled, and words that may still change. */
  stable: string;
  tentative: string;
  latency: number | null;
}

const empty: Transcript = { final: [], stable: '', tentative: '', latency: null };

interface Active {
  socket: WebSocket;
  stream: MediaStream;
  context: AudioContext;
  worklet?: AudioWorkletNode;
}

/** Streams the microphone to the server and keeps the transcript that comes back. */
export function useTranscriber() {
  const active = useRef<Active | null>(null);
  const attempt = useRef(0); // a newer start, or leaving the page, makes older ones give up
  const [state, setState] = useState<TranscriberState>('idle');
  const [transcript, setTranscript] = useState<Transcript>(empty);
  const [summary, setSummary] = useState<TranscriptSummary | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  const releaseMic = useCallback(() => {
    const a = active.current;
    if (!a) return;
    a.stream.getTracks().forEach((t) => t.stop());
    if (a.context.state !== 'closed') void a.context.close();
    setAnalyser(null);
  }, []);

  const release = useCallback(() => {
    attempt.current++;
    releaseMic();
    active.current?.socket.close();
    active.current = null;
  }, [releaseMic]);

  useEffect(() => release, [release]);

  const start = useCallback(async () => {
    release();
    const mine = attempt.current;
    const stale = () => mine !== attempt.current;
    setError(null);
    setSummary(null);
    setTranscript(empty);
    setState('starting');

    const fail = (e: AppError) => {
      if (stale()) return;
      release();
      // Keep the words we have, also the ones that were not final yet.
      setTranscript((t) => settle(t));
      setError(e);
      setState('idle');
    };

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return fail(
        new AppError('mic_blocked', 'Allow microphone access in your browser.', 'Try again'),
      );
    }
    if (stale()) return stream.getTracks().forEach((t) => t.stop());

    const context = new AudioContext();
    const socket = new WebSocket(socketUrl('/transcribe'));
    active.current = { socket, stream, context };

    const listen = async () => {
      await context.audioWorklet.addModule('/pcm-worklet.js');
      if (stale()) return;
      const source = context.createMediaStreamSource(stream);
      const node = context.createAnalyser();
      node.fftSize = 1024;
      const worklet = new AudioWorkletNode(context, 'pcm', {
        numberOfOutputs: 0,
        channelCount: 1,
        channelCountMode: 'explicit',
      });
      worklet.port.onmessage = ({ data }: MessageEvent<ArrayBuffer | null>) => {
        if (socket.readyState !== WebSocket.OPEN) return;
        socket.send(data ?? 'stop'); // null comes last
        if (!data) releaseMic();
      };
      source.connect(node);
      source.connect(worklet);
      if (active.current) active.current.worklet = worklet;
      setAnalyser(node);
      setState('listening');
    };

    socket.onopen = () => socket.send(JSON.stringify({ sample_rate: context.sampleRate }));
    socket.onclose = () => fail(offlineError());
    socket.onmessage = ({ data }: MessageEvent<string>) => {
      if (stale()) return;
      const message = JSON.parse(data) as TranscriptMessage;
      switch (message.type) {
        case 'ready':
          listen().catch(() =>
            fail(new AppError('unknown', 'This browser can’t stream your mic.', 'Try again')),
          );
          break;
        case 'partial':
          setTranscript((t) => ({
            ...t,
            stable: message.stable,
            tentative: message.tentative,
            latency: message.latency_s ?? t.latency,
          }));
          break;
        case 'final':
          setTranscript((t) => ({
            final: message.stable ? [...t.final, message.stable] : t.final,
            stable: '',
            tentative: '',
            latency: message.latency_s ?? t.latency,
          }));
          break;
        case 'done':
          release();
          setSummary(message);
          setState('idle');
          break;
        case 'error': {
          const e = message.error;
          fail(new AppError(e.code, e.message, e.action));
        }
      }
    };
  }, [release, releaseMic]);

  const stop = useCallback(() => {
    setState('finishing');
    active.current?.worklet?.port.postMessage('stop');
  }, []);

  return { state, transcript, summary, analyser, error, start, stop };
}

function settle(t: Transcript): Transcript {
  const rest = `${t.stable} ${t.tentative}`.trim();
  return { ...t, final: rest ? [...t.final, rest] : t.final, stable: '', tentative: '' };
}
