import { createPrivateKey, generateKeyPairSync, sign, hash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import pkg from '../package.json' with { type: 'json' }
import { verifyPackage } from '../src/update-signature.js'

if (process.platform !== 'win32') throw new Error('Sign on the release Windows account')
const store = path.join(process.env.LOCALAPPDATA, 'TapBeakSigning')
const secret = path.join(store, 'release.dpapi')
const pin = 'src/update-key.js'

// Binary pipes keep secret material out of command lines, logs and the checkout.
function dpapi(operation, input) {
  const shell = path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe')
  const script = `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Security
    $data = New-Object System.IO.MemoryStream
    [Console]::OpenStandardInput().CopyTo($data)
    $result = [Security.Cryptography.ProtectedData]::${operation}(
      $data.ToArray(), $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
    [Console]::OpenStandardOutput().Write($result, 0, $result.Length)`
  try {
    return execFileSync(shell, ['-NoProfile', '-NonInteractive', '-Command', script], { input, windowsHide: true })
  } finally {
    input.fill(0)
  }
}

if (process.argv[2] === '--init') {
  if (fs.existsSync(pin) || fs.existsSync(secret)) throw new Error('Refusing to replace an existing signing key')
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const pem = publicKey.export({ format: 'pem', type: 'spki' })
  fs.mkdirSync(store, { recursive: true })
  fs.writeFileSync(secret, dpapi('Protect', privateKey.export({ format: 'der', type: 'pkcs8' })), { flag: 'wx' })
  fs.writeFileSync(pin, 'module.exports = ' + JSON.stringify(pem) + '\n', { flag: 'wx' })
  console.log('Public key pinned. Keep the signing profile and its Windows recovery backup safe.')
} else {
  const name = pkg.productName + '-' + pkg.version + '-win-x64.exe'
  const file = path.resolve('dist', name)
  const sum = fs.readFileSync(file + '.sha256')
  const digest = hash('sha256', fs.readFileSync(file))
  if (!sum.equals(Buffer.from(digest + '  ' + name + '\n'))) throw new Error('Installer checksum mismatch')
  if (!fs.existsSync(secret)) throw new Error('Use the original Windows signing profile')
  const data = dpapi('Unprotect', fs.readFileSync(secret))
  try {
    const key = createPrivateKey({ format: 'der', type: 'pkcs8', key: data })
    const signature = sign(null, sum, key)
    verifyPackage(name, sum, signature)
    fs.writeFileSync(file + '.sha256.sig', signature)
    console.log('Signed and verified', name)
  } finally {
    data.fill(0)
  }
}
