const test = require('node:test')
const assert = require('node:assert/strict')
const { generateKeyPairSync, hash, sign } = require('node:crypto')
const { verifyPackage } = require('../src/update-signature')
const { createUpdater } = require('../src/updates')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const name = 'TapBeak-1.0.10-win-x64.exe'
const payload = Buffer.from('test installer')
const digest = hash('sha256', payload)
const checksum = Buffer.from(digest + '  ' + name + '\n')
const signature = sign(null, checksum, privateKey)

test('a signed checksum authorizes only the exact Windows package and signer', () => {
  assert.equal(verifyPackage(name, checksum, signature, publicKey), digest)
  assert.throws(() => verifyPackage(name, checksum, signature, generateKeyPairSync('ed25519').publicKey))
  assert.throws(() => verifyPackage('TapBeak-2.0.0-win-x64.exe', checksum, signature, publicKey))
  const other = Buffer.from(checksum.toString().replace(digest, '0'.repeat(64)))
  assert.throws(() => verifyPackage(name, other, signature, publicKey))
  const extra = Buffer.concat([checksum, checksum])
  assert.throws(() => verifyPackage(name, extra, sign(null, extra, privateKey), publicKey))
})

const latest = 'https://api.github.com/repos/karatekah/TapBeak/releases/latest'
const download = 'https://github.com/karatekah/TapBeak/releases/download/v1.0.10/'
const release = {
  tag_name: 'v1.0.10', prerelease: false, draft: false,
  assets: [{ name, size: payload.length }, { name: name + '.sha256' }, { name: name + '.sha256.sig' }]
}

function fixture(t, options = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tapbeak-updates-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  const calls = []
  const replies = new Map([
    [latest, () => Response.json(release)],
    [download + name + '.sha256', () => new Response(checksum)],
    [download + name + '.sha256.sig', () => new Response(signature)],
    [download + name, () => new Response(payload)]
  ])
  const updater = createUpdater({
    version: '1.0.6', directory, publicKey,
    request: async (url, init) => {
      calls.push(url)
      return replies.get(url)(init)
    }, ...options
  })
  return { updater, directory, calls, replies }
}

test('no network without consent, and only a strictly newer stable release qualifies', async t => {
  const { updater, calls, replies } = fixture(t)
  await updater.check()
  assert.deepEqual(calls, [])
  for (const other of [{ draft: true }, { prerelease: true }, { tag_name: 'v1.0.10-beta' },
    { tag_name: 'v1.0.6' }, { tag_name: 'v1.0.5' }, { tag_name: 'v0.99.99' },
    { tag_name: 'v1.0.10/../../evil' }, { tag_name: 'v01.0.10' }, { prerelease: undefined }]) {
    replies.set(latest, () => Response.json({ ...release, ...other }))
    if (calls.length === 0) await updater.enable(true)
    else await updater.check()
    assert.equal(updater.status().phase, 'current')
  }
  assert.deepEqual(calls, Array(9).fill(latest))
})

test('an invalid or missing signature stops the update before fetching any installer', async t => {
  const { updater, calls, replies, directory } = fixture(t)
  replies.set(download + name + '.sha256.sig', () => new Response(Buffer.alloc(64)))
  await updater.enable(true)
  assert.equal(updater.status().phase, 'unverified')
  replies.delete(download + name + '.sha256.sig')
  replies.set(latest, () => Response.json({ ...release, assets: release.assets.slice(0, 2) }))
  await updater.check()
  assert.equal(updater.status().phase, 'unverified')
  assert.ok(!calls.includes(download + name))
  assert.deepEqual(fs.readdirSync(directory), [])
})

test('a signed stable update waits for a real quit after dictation, including transcription', async t => {
  const launched = []
  const progress = []
  const { updater, directory, calls, replies } = fixture(t, {
    launch: (file, sha) => launched.push([file, sha]),
    notify: state => progress.push(state)
  })
  const cdn = 'https://release-assets.githubusercontent.com/test'
  replies.set(download + name, () => Response.redirect(cdn))
  replies.set(cdn, () => new Response(payload))
  await updater.enable(true)
  assert.equal(updater.status().phase, 'ready')
  assert.equal(updater.status().next, '1.0.10')
  assert.ok(progress.some(update => update.phase === 'downloading'))
  assert.equal(calls.at(-1), cdn)
  const file = path.join(directory, name)
  assert.deepEqual(fs.readFileSync(file), payload)
  updater.installOnQuit(true)
  assert.deepEqual(launched, [])
  updater.installOnQuit(false)
  updater.installOnQuit(false)
  assert.deepEqual(launched, [[file, digest]])
})

test('turning off during a stalled transfer aborts it, cleans partial data and permits retry', async t => {
  const started = Promise.withResolvers()
  const { updater, calls, replies, directory } = fixture(t, {
    notify: state => { if (state.percent > 0) started.resolve() },
    launch: () => assert.fail('Updates are disabled')
  })
  replies.set(download + name, () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(payload.subarray(0, 4)) }
  })))
  const done = updater.enable(true)
  await started.promise
  const again = updater.check()
  await updater.enable(false)
  assert.equal(updater.status().phase, 'off')
  assert.equal(calls.filter(url => url === latest).length, 1)
  await Promise.all([done, again])
  assert.deepEqual(fs.readdirSync(directory), [])
  replies.set(download + name, () => new Response(payload))
  await updater.enable(true)
  assert.equal(updater.status().phase, 'ready')
  await updater.enable(false)
  updater.installOnQuit(false)
  assert.deepEqual(fs.readdirSync(directory), [])
})

test('a retry clears only stale update files and rejects changed, partial or redirected payloads', async t => {
  const { updater, calls, replies, directory } = fixture(t, { launch: () => assert.fail('Bad update') })
  for (const file of [name + '.part', 'TapBeak-1.0.5-win-x64.exe', 'unrelated.exe']) {
    fs.writeFileSync(path.join(directory, file), payload)
  }
  replies.set(download + name, () => new Response(Buffer.alloc(payload.length)))
  await updater.enable(true)
  assert.equal(updater.status().phase, 'unverified')
  assert.deepEqual(fs.readdirSync(directory), ['unrelated.exe'])
  replies.set(download + name, () => new Response(payload.subarray(0, 2)))
  await updater.check()
  assert.equal(updater.status().phase, 'unverified')
  for (const other of ['https://evil.test/fake', 'http://release-assets.githubusercontent.com/file']) {
    replies.set(download + name, () => Response.redirect(other))
    await updater.check()
    assert.equal(updater.status().phase, 'failed')
    assert.ok(!calls.includes(other))
  }
  replies.set(latest, () => { throw new Error('offline') })
  await updater.check()
  assert.equal(updater.status().phase, 'failed')
  updater.installOnQuit(false)
  assert.deepEqual(fs.readdirSync(directory), ['unrelated.exe'])
})
