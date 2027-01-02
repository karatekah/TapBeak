const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { archive } = require('./whisper-runtime')

const cache = path.resolve(__dirname, '../.local')
const source = path.resolve(__dirname, '../src/Transcribe.cs')
const modified = file => fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0

function installTranscribe(directory, { download = false } = {}) {
  // Keep this build of ggml and its Vulkan backend out of Whisper's plugin search path.
  const folder = path.join(directory, 'transcribe')
  const file = archive('handy-computer/transcribe.cpp/releases/download/v0.6.0/' +
    'transcribe-native-0.6.0-windows-x86_64-cpu-vulkan.tar.gz',
  'd30604227513b5b6545544940806379b5d4e2349efd47265d4db6611cdab453f', download)
  fs.mkdirSync(folder, { recursive: true })
  // Includes the runtime's license, dependency notices and ABI version.
  execFileSync('tar.exe', ['-xf', file, '-C', folder, '--strip-components', '1'], { windowsHide: true })
  const compiler = path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
  execFileSync(compiler, ['/nologo', '/optimize+', '/platform:x64', '/target:exe',
    '/reference:System.Web.Extensions.dll', '/out:' + path.join(folder, 'transcribe-local.exe'), source],
  { stdio: 'inherit', windowsHide: true })
}

if (require.main === module &&
    modified(path.join(cache, 'transcribe/transcribe-local.exe')) < Math.max(modified(source), modified(__filename))) {
  installTranscribe(cache)
}

module.exports = { installTranscribe }
