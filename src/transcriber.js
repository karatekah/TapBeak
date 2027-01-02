const { execFile } = require('node:child_process')
const { existsSync } = require('node:fs')
const path = require('node:path')
const { library, models, modelFile } = require('./models')

const directory = path.join(__dirname, '..', '.local')
const whisper = path.join(directory, 'whisper-cli.exe')
const native = path.join(directory, 'transcribe', 'transcribe-local.exe')
const sampleRate = 16000

async function checkRecognition(model = 'base') {
  const definition = models.find(item => item.id === model)
  if (!definition) return { ready: false, error: 'model' }
  if (!existsSync(definition.engine === 'whisper' ? whisper : native)) return { ready: false, error: 'setup' }
  if (!await library.installed(model)) return { ready: false, error: 'model' }
  return { ready: true }
}

// Both engines read a mono, 16-bit PCM WAV from standard input.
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

function nativeResult(output, timestamps) {
  let result
  try { result = JSON.parse(output) } catch { throw new Error('Invalid recognition output') }
  if (typeof result?.text !== 'string' || !['cpu', 'gpu'].includes(result.backend) ||
      !Array.isArray(result.cues) || (timestamps && result.text && !result.cues.length) ||
      result.cues.some(cue => !Number.isSafeInteger(cue?.startMs) || !Number.isSafeInteger(cue.endMs) ||
        cue.startMs < 0 || cue.endMs < cue.startMs || typeof cue.text !== 'string')) {
    throw new Error('Invalid recognition result')
  }
  return result
}

function runEngine(execute, wav, { model, language, timestamps, signal }, gpu) {
  signal?.throwIfAborted()
  const useWhisper = model.engine === 'whisper'
  const executable = useWhisper ? whisper : native
  const mode = timestamps === 'words' ? 'words' : timestamps ? 'segments' : 'text'
  const args = useWhisper
    ? ['-m', modelFile(model), '-l', language, timestamps ? '-osrt' : '-otxt', '-of', '-', '-f', '-']
    : [path.join(directory, modelFile(model)), language, mode, gpu ? 'gpu' : 'cpu']
  if (useWhisper && timestamps === 'words') args.push('-ml', '1', '-sow')
  // Keep the plugin outside ggml's auto-discovery directory, including on CPU retries.
  const env = { ...process.env }
  for (const key of Object.keys(env)) {
    if (key.toUpperCase() === 'GGML_BACKEND_PATH') delete env[key]
  }
  const options = { cwd: path.dirname(executable), windowsHide: true, env, signal }
  if (gpu) {
    if (useWhisper) env.GGML_BACKEND_PATH = 'gpu/ggml-vulkan.dll'
    // Allow for first-use shader compilation and scale the deadline with the length of the take.
    options.timeout = 45000 + Math.ceil((wav.length - 44) / (2 * sampleRate)) * 1500
  } else if (useWhisper) args.push('-ng', '-np')
  return new Promise((resolve, reject) => {
    const child = execute(executable, args, options, (error, text, log) => {
      if (error) return reject(error)
      if (!useWhisper) {
        try { resolve(nativeResult(text, timestamps)) } catch (failure) { reject(failure) }
        return
      }
      const usedGpu = gpu && /^whisper_backend_init_gpu: using Vulkan\d+ backend\s*$/m.test(log) &&
        !/failed to initialize Vulkan/i.test(log)
      resolve({ text: text.trim(), backend: usedGpu ? 'gpu' : 'cpu' })
    })
    child.stdin.on('error', reject)
    child.stdin.end(wav)
  })
}

function createTranscriber(execute = execFile, check = checkRecognition) {
  const gpuUnavailable = new Set()
  return async function transcribe(samples, options = {}, report) {
    const { model = 'base', language = 'es', useGpu = false, timestamps, signal } = options
    signal?.throwIfAborted()
    if (!(samples instanceof Float32Array)) throw new TypeError('Expected mono audio samples')
    const definition = models.find(item => item.id === model)
    if (!definition) throw new Error('Unknown model')
    if (!definition.languages.includes(language)) throw new Error('Unknown language for this model')
    // Skip accidental taps and near-silence, which can produce invented words.
    if (samples.length < sampleRate / 4 || !samples.some(s => Math.abs(s) >= 0.003)) return timestamps ? [] : ''
    if (!(await check(model)).ready) throw new Error('Missing engine or model')

    const wav = encodeWav(samples)
    const config = { model: definition, language, timestamps, signal }
    const start = performance.now()
    let result
    if (useGpu === true && !gpuUnavailable.has(definition.engine)) {
      try {
        result = await runEngine(execute, wav, config, true)
        // Whisper can complete in CPU mode by itself when no suitable device is found.
        if (result.backend === 'cpu') gpuUnavailable.add(definition.engine)
        else if (!result.text) result = undefined
      } catch {
        signal?.throwIfAborted()
        // Do not run a broken driver again until the next launch.
        gpuUnavailable.add(definition.engine)
      }
    }
    const { text, backend, cues } = result ?? await runEngine(execute, wav, config, false)
    signal?.throwIfAborted()
    report?.({ backend, gpuFallback: useGpu === true && backend === 'cpu', elapsedMs: Math.round(performance.now() - start) })
    return timestamps ? (cues ?? parseCues(text)) : text.trim().replace(/\s+/g, ' ')
  }
}

module.exports = { checkRecognition, createTranscriber, transcribe: createTranscriber() }
