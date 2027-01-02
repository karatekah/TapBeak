import { checkLaunch } from './check-launch.mjs'
import { checkImport } from './check-import.mjs'
import { checkUpdate } from './check-update.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { hash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import pkg from '../package.json' with { type: 'json' }
import { createLibrary, models, modelFile } from '../src/models.js'
import { speakerFiles, digests as speakerDigests } from './speaker-runtime.js'

const name = pkg.productName + '-' + pkg.version + '-win-x64.exe'
const file = path.resolve('dist', name)
const checksum = hash('sha256', fs.readFileSync(file))
assert.equal(fs.readFileSync(file + '.sha256', 'utf8').trim(), checksum + '  ' + name)
const folder = fs.mkdtempSync(path.resolve('.local', 'installer-test-'))
const root = path.join(folder, 'Programs', pkg.productName)
const app = path.join(root, 'resources/app')
const runtime = path.join(app, '.local')
try {
  fs.mkdirSync(path.dirname(root))
  const installer = path.join(path.dirname(root), name)
  fs.copyFileSync(file, installer)
  const start = performance.now()
  execFileSync(installer, ['/S', '/EXTRACT'], { windowsHide: true, timeout: 180000 })
  console.log('Extracted in', Math.round(performance.now() - start), 'ms')
  const metadata = JSON.parse(fs.readFileSync(path.join(app, 'package.json')))
  assert.equal(metadata.version, pkg.version)
  assert.equal(metadata.productName, 'TapBeak')
  assert.equal(metadata.name, 'tapbeak')
  assert.equal(metadata.license, 'MIT')
  assert.deepEqual(fs.readFileSync(path.join(root, 'TapBeak-LICENSE.txt')), fs.readFileSync('LICENSE'))
  assert.deepEqual(fs.readFileSync(path.join(root, 'speakers-LICENSE.txt')), fs.readFileSync('scripts/speakers-LICENSE.txt'))
  assert.deepEqual(fs.readFileSync(path.join(app, 'src/tapbeak.ico')), fs.readFileSync('src/tapbeak.ico'))
  for (const file of ['TapBeak.exe', 'LICENSE', 'LICENSES.chromium.html',
    'whisper-cpp-LICENSE.txt', 'whisper-model-LICENSE.txt']) assert.ok(fs.existsSync(path.join(root, file)), file)
  for (const file of ['whisper-cli.exe', 'windows-input.exe', 'apply-update.exe', 'media-reader.exe', 'whisper.dll']) {
    assert.ok(fs.existsSync(path.join(runtime, file)), file)
  }
  assert.ok(await createLibrary(runtime).installed('base'))
  const native = path.join(runtime, 'transcribe')
  for (const file of ['transcribe-local.exe', 'ggml-cpu-x64.dll', 'ggml-vulkan.dll',
    'licenses/LICENSE', 'licenses/ggml/LICENSE', 'licenses/src/third_party/miniz/LICENSE',
    'licenses/src/third_party/silero_vad/LICENSE']) assert.ok(fs.existsSync(path.join(native, file)), file)
  assert.equal(hash('sha256', fs.readFileSync(path.join(native, 'transcribe.dll'))),
    '5b6e946a852b995b1e2454c105bc418a5af30628e203d83e57ab4e6a55b852e7')
  assert.equal(JSON.parse(fs.readFileSync(path.join(native, 'contract.json'))).version, '0.6.0')
  assert.ok(!fs.readdirSync(native, { recursive: true }).some(name => /\.(bin|gguf)$/i.test(name)))
  const gpu = path.join(runtime, 'gpu')
  assert.deepEqual(fs.readdirSync(gpu), ['ggml-vulkan.dll'])
  assert.equal(hash('sha256', fs.readFileSync(path.join(gpu, 'ggml-vulkan.dll'))),
    '9cc0d9416bf032caa58af66fc7fe700e35a476b74cab94fcb45e08f4eca8213c')
  const speakers = path.join(runtime, 'speakers')
  assert.deepEqual(fs.readdirSync(speakers).sort(), ['embedding.onnx', 'segmentation.onnx'])
  for (const [name, digest] of Object.entries(speakerDigests)) {
    const file = path.join(name.endsWith('.onnx') ? speakers : root, name)
    assert.equal(hash('sha256', fs.readFileSync(file)), digest, name)
  }
  const modules = path.join(app, 'node_modules')
  assert.deepEqual(fs.readdirSync(modules).sort(), ['sherpa-onnx-node', 'sherpa-onnx-win-x64'])
  for (const [name, files] of Object.entries(speakerFiles())) {
    const dir = path.join(modules, name)
    assert.deepEqual(fs.readdirSync(dir).sort(), files.sort())
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'))).version, pkg.devDependencies['sherpa-onnx-node'])
  }
  assert.deepEqual(fs.readdirSync(app).sort(), ['.local', 'node_modules', 'package.json', 'src'])
  for (const file of fs.readdirSync(runtime)) {
    if (file === 'gpu' || file === 'speakers' || file === 'transcribe') continue
    assert.match(file, /^(whisper-cli\.exe|windows-input\.exe|apply-update\.exe|media-reader\.exe|ggml-base\.bin|whisper\.dll|ggml[\w-]*\.dll)$/)
  }
  assert.ok(!fs.existsSync(path.join(root, 'Uninstall.exe')))
  console.log('PASS installer identity, licenses, checksum, offline runtime, model integrity and file selection')
  // Exercise the packaged bridge with optional weights already available on the build PC.
  if (process.env.SPEECH_TEST_WAV) {
    const { transcribe } = createRequire(path.join(app, 'package.json'))('./src/transcriber')
    const pcm = execFileSync(path.join(runtime, 'media-reader.exe'), [path.resolve(process.env.SPEECH_TEST_WAV)],
      { windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
    const audio = Float32Array.from(new Int16Array(pcm.buffer, pcm.byteOffset + 8, (pcm.length - 8) / 2), s => s / 32768)
    for (const model of models.filter(item => item.engine === 'parakeet')) {
      const source = path.resolve('.local', modelFile(model))
      if (!fs.existsSync(source)) continue
      const target = path.join(runtime, modelFile(model))
      fs.linkSync(source, target)
      try {
        const words = await transcribe(audio, { model: model.id, language: 'es', timestamps: 'words' })
        assert.ok(words.length && words.at(-1).endMs > words[0].startMs)
        console.log('PASS packaged', model.name, 'with native word times')
      } finally {
        fs.unlinkSync(target)
      }
    }
  }
  await checkLaunch(root, path.join(folder, 'profile'))
  await checkImport(root, folder)
  await checkUpdate(root, folder)
} finally {
  fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 })
}
