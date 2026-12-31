// AudioWorklet running on the 16 kHz capture graph. Send batches to avoid
// an IPC message per render quantum and flush the tail before acknowledging stop.
class MeetingAudio extends AudioWorkletProcessor {
  constructor() {
    super()
    this.batch = new Int16Array(4096)
    this.used = 0
    this.port.onmessage = () => {
      if (this.used) this.port.postMessage(this.batch.slice(0, this.used))
      this.finished = true
      this.port.postMessage(null)
    }
  }

  process(inputs) {
    if (this.finished) return false
    const samples = inputs[0][0]
    if (samples) {
      for (const sample of samples) {
        this.batch[this.used++] = Math.round(32767 * Math.max(-1, Math.min(1, sample)))
        if (this.used === this.batch.length) {
          this.port.postMessage(this.batch)
          this.used = 0
        }
      }
    }
    return true
  }
}
registerProcessor('meeting-audio', MeetingAudio)
