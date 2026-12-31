const { fork } = require('node:child_process')
const path = require('node:path')
const sentenceEnd = /[.!?…。！？]["'»”)]*$/u

// A Whisper sentence can straddle a change of speaker. Assign each word
// once by greatest intersection, or nearest activity in a gap. A final
// zero-duration word still belongs to the text.
function assignTurns(words, activity, duration, previous) {
  const turns = []
  let current
  for (const word of words) {
    let nearest
    let best = -Infinity
    for (const interval of activity) {
      const score = Math.min(word.endMs, interval.endMs) - Math.max(word.startMs, interval.startMs)
      if (score > best) {
        best = score
        nearest = interval
      }
    }
    const last = turns.at(-1)
    // Whisper can stretch the last word across silence up to the onset
    // of the next phrase. Keep that word with the unfinished sentence.
    if (last && nearest !== current && current.endMs <= nearest.startMs &&
        word.endMs <= nearest.startMs + 350 && sentenceEnd.test(word.text) && !sentenceEnd.test(last.text)) {
      nearest = current
    }
    const speaker = nearest?.speaker ?? previous
    const startMs = Math.min(duration - 1, Math.max(0, nearest?.startMs ?? word.startMs))
    const endMs = Math.min(duration, Math.max(startMs + 1, word.endMs))
    if (last && (nearest === current || startMs <= last.startMs)) {
      last.text += ' ' + word.text
      last.endMs = Math.max(last.endMs, endMs)
    } else {
      if (last) last.endMs = Math.min(last.endMs, startMs)
      turns.push({ speaker, startMs, endMs, text: word.text })
      current = nearest
    }
  }
  return turns
}

function createMeeting(count = 0, signal) {
  let worker
  let previous = 1
  let failed = false
  const close = () => worker?.kill()
  signal.addEventListener('abort', close, { once: true })
  const unavailable = () => Object.assign(new Error('Speaker engine unavailable'), { code: 'speakers' })

  function analyze(samples) {
    signal.throwIfAborted()
    if (failed) throw unavailable()
    if (!worker) {
      worker = fork(path.join(__dirname, 'speaker-worker.js'), [String(count)], {
        cwd: path.join(__dirname, '../.local/speakers'), windowsHide: true, execArgv: [],
        serialization: 'advanced', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: ['ignore', 'ignore', 'ignore', 'ipc']
      })
      worker.on('error', () => { failed = true })
      worker.on('exit', () => { failed = true })
    }
    return new Promise((resolve, reject) => {
      function cleanup() {
        worker.off('error', fail)
        worker.off('exit', fail)
        worker.off('message', receive)
      }
      function fail() {
        cleanup()
        reject(signal.aborted ? signal.reason : unavailable())
      }
      function receive(turns) {
        cleanup()
        resolve(turns)
      }
      worker.once('exit', fail)
      worker.once('error', fail)
      worker.once('message', receive)
      worker.send(samples, error => { if (error) fail() })
    })
  }

  return {
    async transcribe(audio, options, recognize) {
      if (count === 1) {
        const cues = await recognize(audio, options)
        return cues.map(cue => ({ ...cue, speaker: 1 }))
      }
      if (audio.length < 4000 || !audio.some(value => Math.abs(value) >= 0.003)) return []
      const activity = await analyze(audio)
      signal.throwIfAborted()
      const words = await recognize(audio, { ...options, timestamps: 'words' })
      const turns = assignTurns(words, activity, Math.round(audio.length / 16), previous)
      previous = turns.at(-1)?.speaker ?? previous
      return turns
    },
    close() {
      signal.removeEventListener('abort', close)
      close()
    }
  }
}

module.exports = { createMeeting, assignTurns }
