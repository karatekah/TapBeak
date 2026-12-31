const { execFile } = require('node:child_process')
const { existsSync } = require('node:fs')
const path = require('node:path')
const { library, languages } = require('./models')

const directory = path.join(__dirname, '..', '.local')
const executable = path.join(directory, 'whisper-cli.exe')
const sampleRate = 16000

async function checkRecognition(model = 'base') {
  if (!existsSync(executable)) return { ready: false, error: 'setup' }
  if (!await library.installed(model)) return { ready: false, error: 'model' }
  return { ready: true }
}

// whisper-cli reads a mono, 16-bit PCM WAV from standard input.
function encodeWav(samples) {
  const bytes = samples.length * 2
  const wav = Buffer.alloc(44 + bytes)
  wav.write('RIFF')
  wav.writeUInt32LE(36 + bytes, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(sampleRate, 24)
  wav.writeUInt32LE(sampleRate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(bytes, 40)
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]))
    wav.writeInt16LE(Math.round(sample * 32767), 44 + i * 2)
  }
  return wav
}

function parseCues(output) {
  if (!output) return []
  function time(value) {
    const [hours, minutes, seconds, ms] = value.split(/[:,]/).map(Number)
    return ((hours * 60 + minutes) * 60 + seconds) * 1000 + ms
  }
  return output.split(/(?:\r?\n){2,}/).map(block => {
    const [index, range, ...lines] = block.split(/\r?\n/)
    if (!/^\d+$/.test(index) || !/^\d+:\d\d:\d\d,\d{3} --> \d+:\d\d:\d\d,\d{3}$/.test(range)) {
      throw new Error('Invalid Whisper timestamps')
    }
    const [startMs, endMs] = range.split(' --> ').map(time)
    return { startMs, endMs, text: lines.join(' ').trim().replace(/\s+/g, ' ') }
  }).filter(cue => cue.text)
}

function runWhisper(execute, wav, { model, language, timestamps, signal }, gpu) {
  signal?.throwIfAborted()
  const args = ['-m', 'ggml-' + model + '.bin', '-l', language, timestamps ? '-osrt' : '-otxt', '-of', '-', '-f', '-']
  if (timestamps === 'words') args.push('-ml', '1', '-sow')
  // Keep the plugin outside ggml's auto-discovery directory, including on CPU retries.
  const env = { ...process.env }
  for (const key of Object.keys(env)) {
    if (key.toUpperCase() === 'GGML_BACKEND_PATH') delete env[key]
  }
  const options = { cwd: directory, windowsHide: true, env, signal }
  if (gpu) {
    env.GGML_BACKEND_PATH = 'gpu/ggml-vulkan.dll'
    // Allow for first-use shader compilation and scale the deadline with the length of the take.
    options.timeout = 45000 + Math.ceil((wav.length - 44) / (2 * sampleRate)) * 1500
  } else args.push('-ng', '-np')
  return new Promise((resolve, reject) => {
    const child = execute(executable, args, options, (error, text, log) => {
      if (error) return reject(error)
      const usedGpu = gpu && /^whisper_backend_init_gpu: using Vulkan\d+ backend\s*$/m.test(log) &&
        !/failed to initialize Vulkan/i.test(log)
      resolve({ text: text.trim(), backend: usedGpu ? 'gpu' : 'cpu' })
    })
    child.stdin.on('error', reject)
    child.stdin.end(wav)
  })
}

function createTranscriber(execute = execFile) {
  let gpuUnavailable = false
  return async function transcribe(samples, options = {}, report) {
    const { model = 'base', language = 'es', useGpu = false, timestamps, signal } = options
    signal?.throwIfAborted()
    if (!(samples instanceof Float32Array)) throw new TypeError('Expected mono audio samples')
    if (!languages.includes(language)) throw new Error('Unknown language')
    // Skip accidental taps and near-silence, which can produce invented words.
    if (samples.length < sampleRate / 4 || !samples.some(s => Math.abs(s) >= 0.003)) return timestamps ? [] : ''
    if (!(await checkRecognition(model)).ready) throw new Error('Missing engine or model')

    const wav = encodeWav(samples)
    const config = { model, language, timestamps, signal }
    const start = performance.now()
    let result
    if (useGpu === true && !gpuUnavailable) {
      try {
        result = await runWhisper(execute, wav, config, true)
        // Whisper can complete in CPU mode by itself when no suitable device is found.
        if (result.backend === 'cpu') gpuUnavailable = true
        else if (!result.text) result = undefined
      } catch {
        signal?.throwIfAborted()
        // Do not run a broken driver again until the next launch.
        gpuUnavailable = true
      }
    }
    const { text, backend } = result ?? await runWhisper(execute, wav, config, false)
    signal?.throwIfAborted()
    report?.({ backend, gpuFallback: useGpu === true && backend === 'cpu', elapsedMs: Math.round(performance.now() - start) })
    return timestamps ? parseCues(text) : text.replace(/\s+/g, ' ')
  }
}

module.exports = { checkRecognition, createTranscriber, transcribe: createTranscriber() }
