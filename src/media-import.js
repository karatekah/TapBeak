const { spawn } = require('node:child_process')
const path = require('node:path')
const { transcribe } = require('./transcriber')
const { createMeeting } = require('./meeting')
const { applyRules } = require('./vocabulary.mjs')

const rate = 16000
const capacity = 29 * rate
const milliseconds = samples => Math.round(samples * 1000 / rate)
const failure = code => Object.assign(new Error(code), { code })
const extensions = ['wav', 'mp3', 'm4a', 'aac', 'wma', 'flac', 'mp4', 'mov', 'm4v', 'mkv', 'webm', 'avi', 'wmv', 'ts']

// Cut in the quietest 200 ms near the end of a Whisper window. Leave a little
// audio for the next window and never skip or repeat a sample at the join.
function boundary(samples) {
  const span = rate / 5
  let cut = 28 * rate
  let best = Infinity
  for (let center = cut; center >= 22 * rate; center -= span / 2) {
    let energy = 0
    for (let i = center - span / 2; i < center + span / 2; i++) energy += samples[i] ** 2
    if (energy < best) {
      best = energy
      cut = center
    }
  }
  return cut
}

async function transcribeMedia(chunks, settings, progress, signal, recognize = transcribe) {
  const meeting = settings.meeting ? createMeeting(settings.speakerCount, signal) : null
  try {
    await processMedia(chunks, settings, progress, signal, recognize, meeting)
  } finally {
    meeting?.close()
  }
}

async function processMedia(chunks, settings, progress, signal, recognize, meeting) {
  const { language, model, useGpu, dictionary } = settings
  const buffer = Buffer.alloc(capacity * 2)
  const pcm = new Int16Array(buffer.buffer, buffer.byteOffset, capacity)
  let filled = 0
  let durationMs
  let offset = 0
  let lastEnd = 0

  async function processBlock(count) {
    signal.throwIfAborted()
    const audio = Float32Array.from(pcm.subarray(0, count), value => value / 32768)
    const options = { language, model, useGpu, timestamps: true, signal }
    const cues = meeting
      ? await meeting.transcribe(audio, options, recognize)
      : await recognize(audio, options)
    signal.throwIfAborted()
    const base = milliseconds(offset)
    offset += count
    const processedMs = milliseconds(offset)
    let emitted = false
    for (const cue of cues) {
      signal.throwIfAborted()
      const segment = {
        ...(meeting && { speaker: cue.speaker }),
        startMs: Math.max(lastEnd, base + cue.startMs),
        endMs: Math.min(processedMs, base + cue.endMs),
        text: applyRules(cue.text, dictionary)
      }
      if (segment.startMs >= segment.endMs) continue
      lastEnd = segment.endMs
      emitted = true
      progress({ processedMs, durationMs, segment })
    }
    if (!emitted) progress({ processedMs, durationMs })
    buffer.copyWithin(0, count * 2, filled)
    filled -= count * 2
  }

  // The reader prefixes raw PCM with an eight-byte duration. Pipe boundaries
  // need not align with the header, a sample, or a recognition window.
  for await (const chunk of chunks) {
    signal.throwIfAborted()
    let cursor = 0
    while (cursor < chunk.length) {
      const limit = durationMs === undefined ? 8 : buffer.length
      const bytes = Math.min(limit - filled, chunk.length - cursor)
      chunk.copy(buffer, filled, cursor, cursor + bytes)
      cursor += bytes
      filled += bytes
      if (filled !== limit) continue
      if (durationMs === undefined) {
        durationMs = Number(buffer.readBigInt64LE())
        if (!Number.isSafeInteger(durationMs) || durationMs < 0) throw failure('format')
        filled = 0
        progress({ processedMs: 0, durationMs })
      } else await processBlock(boundary(pcm))
    }
  }
  signal.throwIfAborted()
  if (durationMs === undefined || filled % 2) throw failure('format')
  if (filled) await processBlock(filled / 2)
  if (!lastEnd) throw failure('empty')
}

async function* readMedia(file, signal) {
  signal.throwIfAborted()
  const reader = path.join(__dirname, '..', '.local', 'media-reader.exe')
  const child = spawn(reader, [file], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
  const closed = new Promise(resolve => {
    child.once('error', () => resolve(-1))
    child.once('close', resolve)
  })
  const stop = () => { if (child.exitCode === null) child.kill() }
  signal.addEventListener('abort', stop, { once: true })
  try {
    yield* child.stdout
    const code = await closed
    signal.throwIfAborted()
    const errors = { 2: 'audio', 3: 'format', 5: 'local', 6: 'decoder' }
    if (code !== 0) throw failure(errors[code] || 'setup')
  } finally {
    signal.removeEventListener('abort', stop)
    stop()
    await closed
  }
}

async function importMedia(file, settings, progress, signal) {
  if (!/^[a-z]:\\[^:]+$/i.test(file) || !extensions.includes(path.extname(file).slice(1).toLowerCase())) {
    throw failure('local')
  }
  await transcribeMedia(readMedia(file, signal), settings, progress, signal)
}

module.exports = { importMedia, transcribeMedia, extensions }
