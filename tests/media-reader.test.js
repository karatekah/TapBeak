const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { execFileSync, spawnSync } = require('node:child_process')

const reader = path.resolve('.local/media-reader.exe')
const windows = { skip: process.platform !== 'win32' }

function source(t, data) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tapbeak-media-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  const file = path.join(directory, 'Grabación ①.wav')
  fs.writeFileSync(file, data)
  return file
}

test('Windows decodes a local stereo WAV to one second of 16 kHz mono PCM with duration', windows, t => {
  const bytes = 48000 * 4
  const wav = Buffer.alloc(44 + bytes)
  wav.write('RIFF')
  wav.writeUInt32LE(bytes + 36, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(2, 22)
  wav.writeUInt32LE(48000, 24)
  wav.writeUInt32LE(bytes, 28)
  wav.writeUInt16LE(4, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(bytes, 40)
  for (let i = 0; i < 48000; i++) wav.writeInt16LE(Math.round(12000 * Math.sin(i / 15)), 44 + i * 4)
  const file = source(t, wav)
  const data = execFileSync(reader, [file], { windowsHide: true, timeout: 15000 })
  assert.equal(data.readBigInt64LE(), 1000n)
  assert.ok(Math.abs(data.length - 8 - 32000) < 320)
  assert.ok(data.subarray(8).some(value => value > 0))
  assert.deepEqual(fs.readFileSync(file), wav)
})

test('Windows rejects invalid files, URLs and relative paths without output', windows, t => {
  const bad = source(t, Buffer.from('invalid'))
  for (const input of [bad, bad + '|', 'https://example.invalid/test.mp4', 'test.wav']) {
    const result = spawnSync(reader, [input], { windowsHide: true, timeout: 10000 })
    assert.equal(result.status, 3)
    assert.equal(result.stdout.length, 0)
  }
})
