const { execFileSync } = require('node:child_process')
const { hash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

const cache = path.resolve(__dirname, '../.local/speakers')
const releases = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/'
const segmentation = 'sherpa-onnx-pyannote-segmentation-3-0'
const digests = {
  'segmentation.onnx': '220ad67ca923bef2fa91f2390c786097bf305bceb5e261d4af67b38e938e1079',
  'embedding.onnx': '6928c40c3b5c695352998c261cb6f2250c4e52a991e324c0f63c2e10fe7c31f8',
  'onnxruntime-NOTICES.txt': '0e07b95f3a8d6230037707c5c4a2b554d12c4cb67369669ac255635528ffcee2'
}

function valid(file, checksum) {
  return fs.existsSync(file) && hash('sha256', fs.readFileSync(file)) === checksum
}

function download(name, url, checksum = digests[name]) {
  const file = path.join(cache, name)
  if (valid(file, checksum)) return file
  const partial = file + '.part'
  console.log('Downloading ' + name)
  try {
    execFileSync('curl.exe', ['-fL', '--retry', '2', '-o', partial, url], { windowsHide: true })
    if (!valid(partial, checksum)) throw new Error('Checksum mismatch for ' + name)
    fs.renameSync(partial, file)
  } finally {
    fs.rmSync(partial, { force: true })
  }
  return file
}

function prepareSpeakers() {
  // Detect npm installs that omitted the platform-specific optional dependency.
  require('sherpa-onnx-node')
  fs.mkdirSync(cache, { recursive: true })
  const model = path.join(cache, 'segmentation.onnx')
  if (!valid(model, digests['segmentation.onnx'])) {
    const archive = download('segmentation.tar.bz2', releases + 'speaker-segmentation-models/' + segmentation + '.tar.bz2',
      '24615ee884c897d9d2ba09bb4d30da6bb1b15e685065962db5b02e76e4996488')
    const bytes = execFileSync('tar.exe', ['-xOf', archive, segmentation + '/model.onnx'],
      { windowsHide: true, maxBuffer: 8 * 1024 * 1024 })
    if (hash('sha256', bytes) !== digests['segmentation.onnx']) throw new Error('Invalid segmentation model')
    fs.writeFileSync(model, bytes)
  }
  // "recongition" is the upstream release tag.
  download('embedding.onnx', releases + 'speaker-recongition-models/wespeaker_en_voxceleb_resnet34.onnx')
  download('onnxruntime-NOTICES.txt', 'https://raw.githubusercontent.com/microsoft/onnxruntime/v1.28.2/ThirdPartyNotices.txt')
}

// The JS entry point eagerly requires the other JS wrappers, even for diarization alone.
function speakerFiles() {
  const js = 'sherpa-onnx-node'
  const native = 'sherpa-onnx-win-x64'
  return {
    [js]: ['package.json', ...fs.readdirSync(path.join(__dirname, '../node_modules', js))
      .filter(name => name.endsWith('.js') && name !== 'types.js')],
    [native]: ['index.js', 'package.json', 'sherpa-onnx.node', 'sherpa-onnx-c-api.dll',
      'onnxruntime.dll', 'onnxruntime_providers_shared.dll']
  }
}

function installSpeakers(app) {
  for (const [name, checksum] of Object.entries(digests)) {
    const source = path.join(cache, name)
    if (!valid(source, checksum)) throw new Error('Run npm run setup to repair ' + name)
    const dir = name.endsWith('.onnx') ? path.join(app, '.local/speakers') : path.resolve(app, '../..')
    fs.mkdirSync(dir, { recursive: true })
    fs.copyFileSync(source, path.join(dir, name))
  }
  for (const [moduleName, files] of Object.entries(speakerFiles())) {
    const dir = path.join(app, 'node_modules', moduleName)
    fs.mkdirSync(dir, { recursive: true })
    for (const file of files) {
      fs.copyFileSync(path.join(__dirname, '../node_modules', moduleName, file), path.join(dir, file))
    }
  }
}

module.exports = { prepareSpeakers, installSpeakers, speakerFiles, digests }
