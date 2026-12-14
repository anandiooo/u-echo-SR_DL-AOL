/* global AudioWorkletProcessor, registerProcessor, sampleRate */
// Runs in the browser's audio thread: microphone sound in, 16-bit chunks of about 0.1 s out.
// A plain file, not bundled, because audio worklets load by URL and our CSP blocks data: URLs.
class PcmWorklet extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunk = new Int16Array(Math.round(sampleRate / 10));
    this.used = 0;
    this.port.onmessage = () => {
      // Told to stop: hand over what is left, then say so.
      if (this.used) this.port.postMessage(this.chunk.slice(0, this.used).buffer);
      this.used = 0;
      this.port.postMessage(null);
    };
  }

  process([input]) {
    for (const sample of input[0] ?? []) {
      this.chunk[this.used++] = Math.max(-1, Math.min(1, sample)) * 32767;
      if (this.used === this.chunk.length) {
        this.port.postMessage(this.chunk.slice().buffer);
        this.used = 0;
      }
    }
    return true;
  }
}

registerProcessor('pcm', PcmWorklet);
