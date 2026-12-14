import { useCallback, useEffect, useRef, useState } from 'react';
import { socketUrl } from './api';
import type { TranscriptMessage } from './types';

const FINISH_MS = 8000; // longest wait for the last words

interface Heard {
  /** Finished sentences. */
  final: string;
  /** The current sentence: words that are settled, and words that may still change. */
  stable: string;
  tentative: string;
  /** Seconds between saying something and seeing it. */
  latency: number | null;
}

const nothing: Heard = { final: '', stable: '', tentative: '', latency: null };

interface Active {
  socket: WebSocket;
  context: AudioContext;
  worklet?: AudioWorkletNode;
  /** Every word that was heard, or null if we could not listen. */
  result: Promise<string | null>;
  end: (text: string | null) => void;
}

/**
 * Live speech recognition next to the recorder: streams the same microphone to the server.
 * It is an extra. When it fails, or the GPU is busy, recording goes on without it.
 */
export function useReading() {
  const active = useRef<Active | null>(null);
  const [state, setState] = useState<'off' | 'starting' | 'listening'>('off');
  const [heard, setHeard] = useState<Heard>(nothing);

  const cancel = useCallback(() => active.current?.end(null), []);
  useEffect(() => cancel, [cancel]);

  const start = useCallback(
    (stream: MediaStream) => {
      cancel();
      setHeard(nothing);
      setState('starting');

      const context = new AudioContext();
      const socket = new WebSocket(socketUrl('/transcribe'));
      let resolve: (text: string | null) => void;
      const result = new Promise<string | null>((r) => (resolve = r));
      const mine: Active = {
        socket,
        context,
        result,
        end: (text) => {
          if (active.current !== mine) return;
          active.current = null;
          socket.close();
          void context.close();
          setState('off');
          resolve(text);
        },
      };
      active.current = mine;

      // The first start loads the models. Keep the sound until then, so no words are lost.
      let ready = false;
      let waiting: (ArrayBuffer | string)[] = [];
      const send = (data: ArrayBuffer | string) => {
        if (!ready) waiting.push(data);
        else if (socket.readyState === WebSocket.OPEN) socket.send(data);
      };

      const listen = async () => {
        await context.audioWorklet.addModule('/pcm-worklet.js');
        if (active.current !== mine) return;
        mine.worklet = new AudioWorkletNode(context, 'pcm', {
          numberOfOutputs: 0,
          channelCount: 1,
          channelCountMode: 'explicit',
        });
        mine.worklet.port.onmessage = ({ data }: MessageEvent<ArrayBuffer | null>) =>
          send(data ?? 'stop'); // null comes last
        context.createMediaStreamSource(stream).connect(mine.worklet);
      };
      listen().catch(() => mine.end(null));

      const final: string[] = [];
      socket.onopen = () => socket.send(JSON.stringify({ sample_rate: context.sampleRate }));
      socket.onclose = () => mine.end(null);
      socket.onmessage = ({ data }: MessageEvent<string>) => {
        if (active.current !== mine) return;
        const message = JSON.parse(data) as TranscriptMessage;
        switch (message.type) {
          case 'ready':
            ready = true;
            waiting.forEach(send);
            waiting = [];
            setState('listening');
            break;
          case 'partial':
          case 'final': {
            const done = message.type === 'final';
            if (done) final.push(message.stable);
            setHeard((h) => ({
              final: final.join(' '),
              stable: done ? '' : message.stable,
              tentative: done ? '' : message.tentative,
              latency: message.latency_s ?? h.latency,
            }));
            break;
          }
          case 'done':
            mine.end(final.join(' '));
            break;
          case 'error':
            mine.end(null);
        }
      };
    },
    [cancel],
  );

  /** No more sound. Gives every word that was heard, or null if we could not listen. */
  const finish = useCallback((): Promise<string | null> => {
    const mine = active.current;
    if (!mine) return Promise.resolve(null);
    if (mine.worklet) mine.worklet.port.postMessage('stop');
    else mine.end(null);
    setTimeout(() => mine.end(null), FINISH_MS);
    return mine.result;
  }, []);

  return { state, heard, start, finish };
}
