// Runs beside the page: gathers the microphone's sound into tenths of a second and hands them over.
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.box = new Float32Array(1600); this.n = 0; }
  process(inputs) {
    const from = inputs[0][0];
    if (from) for (let i = 0; i < from.length; i++) { this.box[this.n++] = from[i]; if (this.n === this.box.length) { this.port.postMessage(this.box); this.box = new Float32Array(1600); this.n = 0; } }
    return true;
  }
}
registerProcessor('mic', Mic);
