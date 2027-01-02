const test = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const { hash } = require('node:crypto')
const { createTranscriber, transcribe } = require('../src/transcriber')
const { library } = require('../src/models')

test('Windows setup isolates the verified Vulkan plugin from CPU auto-discovery', t => {
  if (process.platform !== 'win32') return t.skip('Windows runtime')
  const plugin = readFileSync('.local/gpu/ggml-vulkan.dll')
  assert.equal(hash('sha256', plugin), '9cc0d9416bf032caa58af66fc7fe700e35a476b74cab94fcb45e08f4eca8213c')
})

test('empty input and silence produce no text, even without a model', async () => {
  assert.equal(await transcribe(new Float32Array()), '')
  assert.equal(await transcribe(new Float32Array(16000)), '')
})

test('unsupported language codes never reach the engine', async () => {
  const samples = new Float32Array(8000).fill(0.1)
  await assert.rejects(transcribe(samples, { language: '--translate' }), /Unknown language/)
})

// Replace only the Windows process boundary. Capture exactly what the CLI receives on stdin.
function engine(replies, check) {
  const calls = []
  const recognize = createTranscriber((file, args, options, done) => ({
    stdin: {
      on() {},
      end(wav) {
        calls.push({ file, args, options, wav: Buffer.from(wav) })
        const { error, text, log } = replies.shift()
        done(error, text, log)
      }
    }
  }), check)
  return { calls, recognize }
}

test('GGUF recognition isolates libraries and CPU retries, with native timestamps for meetings', async () => {
  const cues = [{ startMs: 30, endMs: 410, text: '¡Hola!' }]
  const { recognize, calls } = engine([
    { error: new Error('GPU failed') },
    { text: JSON.stringify({ text: '¡Hola!', backend: 'cpu', cues }) },
    { text: 'Whisper', log: 'whisper_backend_init_gpu: using Vulkan0 backend' }
  ], async () => ({ ready: true }))
  const samples = new Float32Array(16000).fill(0.3)
  const options = { model: 'parakeet-ultra', language: 'es', timestamps: 'words', useGpu: true }
  await assert.rejects(recognize(samples, { ...options, language: 'ja' }), /language/)
  assert.deepEqual(await recognize(samples, options), cues)
  assert.match(calls[0].file, /transcribe[\\/]transcribe-local\.exe$/)
  assert.match(calls[0].args[0], /[\\/]parakeet-ultra\.gguf$/)
  assert.deepEqual(calls[0].args.slice(1), ['es', 'words', 'gpu'])
  assert.equal(calls[0].options.env.GGML_BACKEND_PATH, undefined)
  assert.equal(calls[1].args.at(-1), 'cpu')
  assert.deepEqual(calls[0].wav, calls[1].wav)
  assert.equal(await recognize(samples, { useGpu: true }), 'Whisper')
  assert.equal(calls[2].options.env.GGML_BACKEND_PATH, 'gpu/ggml-vulkan.dll')
})

test('Parakeet imports reject corrupt output instead of inventing timestamps', async () => {
  const input = new Float32Array(16000).fill(0.1)
  const config = { model: 'parakeet-v3', language: 'auto', timestamps: true }
  const valid = { text: 'Hola', backend: 'cpu', cues: [{ startMs: 10, endMs: 840, text: 'Hola' }] }
  const { recognize, calls } = engine([
    { text: 'incomplete' },
    { text: JSON.stringify({ ...valid, cues: [] }) },
    { text: JSON.stringify({ ...valid, cues: [{ startMs: 88, endMs: 3, text: 'Hola' }] }) },
    { text: JSON.stringify(valid) }
  ], async () => ({ ready: true }))
  for (let i = 0; i < 3; i++) await assert.rejects(recognize(input, config), /Invalid recognition/)
  assert.deepEqual(await recognize(input, config), valid.cues)
  assert.deepEqual(calls[0].args.slice(1), ['auto', 'segments', 'cpu'])
})

test('file imports request in-memory cue times and skip silent audio', async () => {
  const { recognize, calls } = engine([{
    text: '1\r\n00:00:01,100 --> 00:00:02,050\r\n Hello!\r\n\r\n2\r\n00:00:02,100 --> 00:00:05,000\r\n Second\nline.\r\n\r\n'
  }])
  const options = { timestamps: true, language: 'en' }
  assert.deepEqual(await recognize(new Float32Array(16000), options), [])
  assert.deepEqual(await recognize(new Float32Array(80000).fill(0.25), options), [
    { startMs: 1100, endMs: 2050, text: 'Hello!' },
    { startMs: 2100, endMs: 5000, text: 'Second line.' }
  ])
  assert.equal(calls.length, 1)
  assert.ok(calls[0].args.includes('-osrt'))
  assert.equal(calls[0].args[calls[0].args.indexOf('-of') + 1], '-')
})

test('meeting recognition skips blank SRT tokens but retains the final word at the cutoff', async () => {
  const { recognize, calls } = engine([{
    text: '1\r\n00:00:00,000 --> 00:00:00,040\r\n\r\n\r\n2\r\n00:00:00,040 --> 00:00:00,990\r\n See\r\n\r\n3\r\n00:00:00,990 --> 00:00:00,990\r\n you.\r\n'
  }])
  const words = await recognize(new Float32Array(16000).fill(0.1), { timestamps: 'words' })
  assert.deepEqual(words.map(w => w.text), ['See', 'you.'])
  assert.ok(calls[0].args.includes('-sow'))
})

test('cancelling a GPU file import stops recognition without retrying or disabling GPU', async () => {
  const controller = new AbortController()
  const calls = []
  const recognize = createTranscriber((file, args, { signal }, done) => ({
    stdin: {
      on() {},
      end() {
        calls.push({ args, signal })
        if (calls.length > 1) return done(null, 'OK', 'whisper_backend_init_gpu: using Vulkan0 backend')
        controller.abort()
        done(new Error('stopped'))
      }
    }
  }))
  const samples = new Float32Array(16000).fill(0.1)
  const options = { useGpu: true, signal: controller.signal, timestamps: true }
  await assert.rejects(recognize(samples, options), { name: 'AbortError' })
  assert.equal(calls[0].signal, controller.signal)
  assert.equal(await recognize(samples, { useGpu: true }), 'OK')
  assert.equal(calls.length, 2)
  assert.ok(!calls[1].args.includes('-ng'))
})

test('an opt-in dictation reports GPU only when Whisper actually used Vulkan', async () => {
  const { recognize, calls } = engine([{
    text: '  Una\nfrase.\n', log: 'whisper_backend_init_gpu: using Vulkan0 backend\n'
  }])
  let stats
  const samples = new Float32Array(16000).fill(0.2)
  assert.equal(await recognize(samples, { useGpu: true }, value => { stats = value }), 'Una frase.')
  assert.equal(stats.backend, 'gpu')
  assert.equal(stats.gpuFallback, false)
  assert.ok(stats.elapsedMs >= 0)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].args.includes('-ng'), false)
  assert.equal(calls[0].options.env.GGML_BACKEND_PATH, 'gpu/ggml-vulkan.dll')
  assert.ok(calls[0].options.timeout > 0)
})

test('a GPU crash retries the identical audio and language once in an isolated CPU process', async () => {
  const { recognize, calls } = engine([
    { error: new Error('Device lost'), text: 'Partial' },
    { text: 'Complete.' }, { text: 'Another take.' }
  ])
  const samples = new Float32Array(24000).fill(0.125)
  samples[23000] = -1
  const options = { useGpu: true, language: 'en' }
  const reports = []
  assert.equal(await recognize(samples, options, result => reports.push(result)), 'Complete.')
  assert.equal(reports.length, 1)
  assert.equal(reports[0].backend, 'cpu')
  assert.equal(reports[0].gpuFallback, true)
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[1].wav, calls[0].wav)
  assert.equal(calls[1].wav.readInt16LE(44 + 23000 * 2), -32767)
  assert.equal(calls[1].args.includes('-ng'), true)
  assert.equal(calls[1].options.env.GGML_BACKEND_PATH, undefined)
  for (const { args } of calls) {
    assert.equal(args[args.indexOf('-l') + 1], 'en')
    assert.equal(args[args.indexOf('-m') + 1], 'ggml-base.bin')
  }
  assert.equal(await recognize(samples, options), 'Another take.')
  assert.ok(calls[2].args.includes('-ng'), 'do not repeatedly hit a broken driver in the same session')
})

test('a driverless PC accepts Whisper’s own CPU fallback without duplicating the take', async () => {
  const { recognize, calls } = engine([
    { text: 'Local.', log: 'whisper_backend_init_gpu: no GPU found' },
    { text: 'Next.' }
  ])
  const samples = new Float32Array(8000).fill(0.2)
  let stats
  assert.equal(await recognize(samples, { useGpu: true }, value => { stats = value }), 'Local.')
  assert.equal(stats.backend, 'cpu')
  assert.ok(stats.gpuFallback)
  assert.equal(await recognize(samples, { useGpu: true }), 'Next.')
  assert.equal(calls.length, 2)
  assert.ok(calls[1].args.includes('-ng'))
})

test('an empty GPU result gets a CPU check and a failed CPU retry surfaces the error', async () => {
  const { recognize, calls } = engine([
    { text: '  ', log: 'whisper_backend_init_gpu: using Vulkan0 backend' },
    { text: 'Rescatado.' },
    { error: new Error('timeout') },
    { error: new Error('CPU failure') }
  ])
  const samples = new Float32Array(8000).fill(0.2)
  assert.equal(await recognize(samples, { useGpu: true }), 'Rescatado.')
  await assert.rejects(recognize(samples, { useGpu: true }), /CPU failure/)
  assert.equal(calls.length, 4)
})

test('CPU is the default and does not retry failed dictations', async () => {
  const { recognize, calls } = engine([{ error: new Error('CPU failure') }])
  await assert.rejects(recognize(new Float32Array(8000).fill(0.2)), /CPU failure/)
  assert.equal(calls.length, 1)
  assert.ok(calls[0].args.includes('-ng'))
  assert.equal(calls[0].options.env.GGML_BACKEND_PATH, undefined)
})

function synthesize(language) {
  // Synthesize a known sentence in memory so no recording needs to ship with the test.
  const pcm = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Speech
    $speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $voice = $speaker.GetInstalledVoices() | Where-Object {
      $_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq '${language}'
    } | Select-Object -First 1
    if (-not $voice) { exit 0 }
    $speaker.SelectVoice($voice.VoiceInfo.Name)
    $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000, 16, 1)
    $stream = [System.IO.MemoryStream]::new()
    $speaker.SetOutputToAudioStream($stream, $format)
    if ('${language}' -eq 'es') {
      $speaker.Speak('Buenos días. Hoy vamos a preparar una taza de café en la cocina.')
    } else {
      $speaker.Speak('Good morning. Today we are going to make a cup of coffee in the kitchen.')
    }
    $speaker.Dispose()
    $stream.WriteTo([Console]::OpenStandardOutput())
  `], { windowsHide: true })
  const audio = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2)
  return Float32Array.from(audio, sample => sample / 32768)
}

for (const [voice, language, expected] of [
  ['es', 'es', /café en la cocina/i],
  ['en', 'auto', /coffee in the kitchen/i]
]) {
  test('offline transcription with ' + voice + ' speech and language ' + language, async t => {
    if (process.platform !== 'win32') return t.skip('Requires Windows speech synthesis')
    const samples = synthesize(voice)
    if (!samples.length) return t.skip('Install a Windows voice for ' + voice)
    const model = await library.installed('base') ? 'base' : (await library.list()).find(item => item.installed)?.id
    assert.ok(model, 'Install a model before testing offline recognition')
    assert.match(await transcribe(samples, { model, language }), expected)
  })
}
