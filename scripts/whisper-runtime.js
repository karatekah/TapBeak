const { execFileSync } = require('node:child_process')
const { hash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

const cache = path.resolve(__dirname, '../.local')
const digest = file => hash('sha256', fs.readFileSync(file))

function archive(source, checksum, download) {
  const file = path.join(cache, path.basename(source))
  if (fs.existsSync(file) && digest(file) === checksum) return file
  if (!download) throw new Error('Run npm run setup to repair ' + path.basename(file))
  const partial = file + '.part'
  console.log('Downloading ' + path.basename(file))
  try {
    execFileSync('curl.exe', ['-fL', '--retry', '2', '-o', partial, 'https://github.com/ggml-org/' + source],
      { stdio: 'inherit', windowsHide: true })
    if (digest(partial) !== checksum) throw new Error('Checksum mismatch for ' + path.basename(file))
    fs.renameSync(partial, file)
  } finally {
    fs.rmSync(partial, { force: true })
  }
  return file
}

function installWhisper(directory, { download = false } = {}) {
  const cpu = archive('whisper.cpp/releases/download/b5907/whisper-bin-x64.zip',
    'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b', download)
  // These builds share the same ggml headers and Vulkan sources. Update the pair together.
  // Only the ggml plugin is extracted. Whisper remains the sole speech engine.
  const vulkan = archive('llama.cpp/releases/download/b12359/llama-b12359-bin-win-vulkan-x64.zip',
    'e8d18c6e4210cca87e7307c2ea78363ac8d158e4e1397358ec96ab70b53a0d5e', download)
  const gpu = path.join(directory, 'gpu')
  fs.mkdirSync(gpu, { recursive: true })
  execFileSync('tar.exe', ['-xf', cpu, '-C', directory, '--strip-components', '1',
    'Release/whisper-cli.exe', 'Release/whisper.dll', 'Release/ggml*.dll'])
  execFileSync('tar.exe', ['-xf', vulkan, '-C', gpu, 'ggml-vulkan.dll'])
}

module.exports = { installWhisper }
