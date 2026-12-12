export const formatTime = (seconds: number) => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Reduce peaks to `count` bars, keeping the loudest value in each bucket. */
export function resamplePeaks(data: Float32Array, count: number): Float32Array {
  if (count >= data.length) return data;
  const out = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const end = Math.floor(((i + 1) * data.length) / count);
    for (let j = Math.floor((i * data.length) / count); j < end; j++) {
      out[i] = Math.max(out[i], Math.abs(data[j]));
    }
  }
  return out;
}

/** Decode audio and return normalised peaks for <Waveform>. */
export async function readPeaks(audio: Blob, count = 160): Promise<Float32Array> {
  const ctx = new AudioContext();
  try {
    const buffer = await ctx.decodeAudioData(await audio.arrayBuffer());
    const peaks = resamplePeaks(buffer.getChannelData(0), count);
    const max = peaks.reduce((a, b) => Math.max(a, b), 0) || 1;
    return peaks.map((p) => p / max);
  } finally {
    void ctx.close();
  }
}
