const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { openHistory } = require('../src/history')
const { createDictation } = require('../src/dictation')

// Node has no Electron vault. The desktop test exercises Windows safeStorage.
function profile(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'tapbeak-history-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  const file = path.join(folder, 'history.bin')
  const storage = {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async value => Buffer.from(value),
    decryptStringAsync: async bytes => ({ result: bytes.toString() })
  }
  return { open: () => openHistory(file, storage), storage, file }
}

test('history keeps only new final dictations after opt-in, never old drafts or silence', async t => {
  const { open, file } = profile(t)
  const dictation = createDictation({}, async text => text, undefined, open())
  async function record(text, historyEnabled) {
    dictation.start(false, { historyEnabled, dictionary: [{ heard: 'tap beak', written: 'TapBeak' }] })
    await dictation.finish(text)
    dictation.reset()
  }
  await record('Private', false)
  assert.equal(fs.existsSync(file), false)
  await record('Hello tap beak', true)
  await record('', true)
  await record('Otra frase', true)
  await record('Off again', false)
  assert.deepEqual((await open().list()).map(entry => entry.text), ['Otra frase', 'Hello TapBeak'])
})

test('deleting one of two identical phrases and clearing everything persist after restart', async t => {
  const { open, file } = profile(t)
  const history = open()
  await history.append('Igual')
  await history.append('Igual')
  const [newest, first] = await history.list()
  await history.remove(first.id)
  assert.deepEqual(await open().list(), [newest])
  await history.clear()
  assert.deepEqual(await open().list(), [])
  assert.equal(fs.existsSync(file), false)
})

test('an in-flight save cannot bring a cleared dictation back', async t => {
  const { open, storage } = profile(t)
  const history = open()
  const started = Promise.withResolvers()
  const finish = Promise.withResolvers()
  storage.encryptStringAsync = async value => {
    started.resolve()
    await finish.promise
    return Buffer.from(value)
  }
  const save = history.append('Remove this')
  await started.promise
  const clear = history.clear()
  finish.resolve()
  await Promise.all([save, clear])
  assert.deepEqual(await open().list(), [])
})

test('only the latest 100 dictations survive a restart', async t => {
  const { open } = profile(t)
  const history = open()
  for (let i = 0; i <= 100; i++) await history.append(String(i))
  const entries = await open().list()
  assert.equal(entries.length, 100)
  assert.equal(entries[0].text, '100')
  assert.equal(entries.at(-1).text, '1')
})

test('unavailable encryption never saves plaintext or loses the delivered dictation', async t => {
  const { open, file, storage } = profile(t)
  storage.isAsyncEncryptionAvailable = async () => false
  const input = { capture: async () => true, insert: async () => true }
  const dictation = createDictation(input, async () => 'Keep this', undefined, open())
  dictation.start(true, { historyEnabled: true })
  assert.deepEqual(await dictation.finish(), { text: 'Keep this', delivery: 'sent', historyError: true })
  assert.equal(fs.existsSync(file), false)
})

test('damaged history is never silently overwritten and can be cleared', async t => {
  const { open, file } = profile(t)
  const history = open()
  fs.writeFileSync(file, '[{}]')
  await assert.rejects(history.list())
  await assert.rejects(history.append('New text'))
  assert.equal(fs.readFileSync(file, 'utf8'), '[{}]')
  await history.clear()
  await history.append('New text')
  assert.equal((await open().list())[0].text, 'New text')
})
