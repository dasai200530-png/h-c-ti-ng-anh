// Gom tiếng từ micro thành từng gói 100 ms, dạng PCM 16 bit, để gửi cho Gemini.
registerProcessor("pcm", class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Int16Array(sampleRate / 10);
    this.n = 0;
    this.sum = 0;
  }
  process([input]) {
    for (const v of input[0] ?? []) {
      const s = Math.max(-1, Math.min(1, v));
      this.buf[this.n++] = s * 32767;
      this.sum += s * s;
      if (this.n === this.buf.length) {
        const pcm = this.buf.slice();
        this.port.postMessage({ pcm, loud: Math.sqrt(this.sum / this.n) }, [pcm.buffer]);
        this.n = this.sum = 0;
      }
    }
    return true;
  }
});
