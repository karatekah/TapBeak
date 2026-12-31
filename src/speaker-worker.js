// Run the native models in a disposable process. Neither audio nor the
// voice references used to link adjacent windows leave this meeting.
const { OfflineSpeakerDiarization, SpeakerEmbeddingExtractor } = require('sherpa-onnx-node')

const cpu = { provider: 'cpu', numThreads: 2, debug: false }
const embedding = { ...cpu, model: 'embedding.onnx' }
const limit = Number(process.argv[2])
const detector = new OfflineSpeakerDiarization({
  segmentation: { ...cpu, pyannote: { model: 'segmentation.onnx' } },
  embedding,
  // A participant can be absent for a whole Whisper window. Never force all
  // expected speakers to occur in every block.
  clustering: { numClusters: 0, threshold: limit ? 0.42 : 0.5 },
  minDurationOn: 0.2,
  minDurationOff: 0.3
})
const extractor = new SpeakerEmbeddingExtractor(embedding)
const voices = []

function normalize(values) {
  const length = Math.hypot(...values)
  if (length) return values.map(x => x / length)
}

function identify(samples) {
  const stream = extractor.createStream()
  stream.acceptWaveform({ samples, sampleRate: 16000 })
  stream.inputFinished()
  if (!extractor.isReady(stream)) return
  // Copy the result into a JS-owned array, also supported by Electron's V8 sandbox.
  const vector = normalize(extractor.compute(stream, false))
  if (!vector) return
  const scores = voices.map(voice => vector.reduce((sum, x, i) => sum + x * voice[i], 0))
  const best = Math.max(...scores)
  if (voices.length < (limit || 6) && best < (limit ? 0.54 : 0.46)) {
    return voices.push(vector)
  }
  const index = scores.indexOf(best)
  if (best >= 0.5 && samples.length >= 16000) {
    voices[index] = normalize(voices[index].map((x, i) => 3 * x + vector[i]))
  }
  return index + 1
}

process.on('message', samples => {
  const turns = detector.process(samples).map(({ start, end, speaker }) => ({
    startMs: Math.max(0, Math.round(start * 1000)),
    endMs: Math.min(Math.round(samples.length / 16), Math.round(end * 1000)),
    speaker
  })).filter(turn => turn.endMs > turn.startMs).sort((a, b) => a.startMs - b.startMs)

  // Sherpa's labels are local to this window. Use the longest occurrence of
  // each voice to match it to a session label, in first appearance order.
  const longest = new Map()
  for (const turn of turns) {
    const previous = longest.get(turn.speaker)
    if (!previous || turn.endMs - turn.startMs > previous.endMs - previous.startMs) {
      longest.set(turn.speaker, turn)
    }
  }
  const labels = new Map()
  for (const [speaker, turn] of longest) {
    const clip = samples.slice(turn.startMs * 16, turn.endMs * 16)
    labels.set(speaker, identify(clip))
  }
  let previous = 1
  for (const turn of turns) {
    turn.speaker = labels.get(turn.speaker) || previous
    previous = turn.speaker
  }
  process.send(turns)
})
