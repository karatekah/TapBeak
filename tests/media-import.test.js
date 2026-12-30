const test = require('node:test')
const assert = require('node:assert/strict')
const { transcribeMedia } = require('../src/media-import')

function media(seconds) {
  const bytes = Buffer.alloc(8 + seconds * 32000, 16)
  bytes.writeBigInt64LE(BigInt(seconds * 1000))
  return bytes
}

test('streamed imports preserve every sample, stop near pauses and offset cues across chunks', async () => {
  const bytes = media(36)
  bytes.fill(0, 8 + 24 * 32000, 8 + 25 * 32000)
  const chunks = [bytes.subarray(0, 7), bytes.subarray(7, 31999), bytes.subarray(31999)]
  const progress = []
  const lengths = []
  const settings = { model: 'small', language: 'en', useGpu: true, autoInsert: true, improveText: true,
    dictionary: [{ heard: 'tap beak', written: 'TapBeak' }] }
  await transcribeMedia(chunks, settings, event => progress.push(event), new AbortController().signal,
    async (audio, options) => {
      lengths.push(audio.length)
      assert.equal(options.language, 'en')
      assert.equal(options.model, 'small')
      assert.equal(options.useGpu, true)
      assert.equal(options.timestamps, true)
      assert.equal(options.autoInsert, undefined)
      assert.equal(options.improveText, undefined)
      return [{ startMs: 300, endMs: 1300, text: 'Welcome to tap beak.' }]
    })
  assert.equal(lengths.length, 2)
  assert.ok(lengths[0] >= 24 * 16000 && lengths[0] <= 25 * 16000)
  assert.equal(lengths[0] + lengths[1], 36 * 16000)
  assert.equal(progress[0].durationMs, 36000)
  assert.equal(progress[0].processedMs, 0)
  const cues = progress.filter(p => p.segment).map(p => p.segment)
  assert.equal(cues.length, 2)
  assert.equal(cues[0].text, 'Welcome to TapBeak.')
  assert.equal(cues[0].startMs, 300)
  assert.equal(cues[1].startMs, lengths[0] / 16 + 300)
  assert.equal(cues[1].endMs, lengths[0] / 16 + 1300)
  assert.equal(progress.at(-1).processedMs, 36000)
})

test('cancelling while Whisper runs stops the reader, drops late results and leaves no queued blocks', async () => {
  const controller = new AbortController()
  let closed = false
  let calls = 0
  async function* reader() {
    try {
      yield media(60)
      assert.fail('Reader advanced after cancellation')
    } finally { closed = true }
  }
  const events = []
  await assert.rejects(transcribeMedia(reader(), {}, data => events.push(data), controller.signal,
    async (_, { signal }) => {
      calls++
      assert.equal(signal, controller.signal)
      controller.abort()
      return [{ startMs: 0, endMs: 100, text: 'late' }]
    }), { name: 'AbortError' })
  assert.ok(closed)
  assert.equal(calls, 1)
  assert.equal(events.length, 1)
  assert.equal(events[0].processedMs, 0)
})

test('silence, damaged streams and out-of-bounds timestamps cannot fabricate segments', async () => {
  const run = (bytes, progress, cues = []) =>
    transcribeMedia([bytes], {}, progress, new AbortController().signal, async () => cues)
  for (const bytes of [Buffer.alloc(3), media(1).subarray(0, 1107)]) {
    await assert.rejects(run(bytes, () => {}), { code: 'format' })
  }
  const events = []
  await assert.rejects(run(media(5), data => events.push(data)), { code: 'empty' })
  assert.ok(!events.some(e => e.segment))
  await run(media(5), data => events.push(data), [
    { startMs: 1900, endMs: 3000, text: 'a' },
    { startMs: 2500, endMs: 5200, text: 'b' },
    { startMs: 5300, endMs: 5400, text: 'overshoot' }
  ])
  const segments = events.filter(x => x.segment).map(x => x.segment)
  assert.deepEqual(segments, [{ startMs: 1900, endMs: 3000, text: 'a' }, { startMs: 3000, endMs: 5000, text: 'b' }])
})

test('a local file is the only allowed source and an invalid media file fails cleanly', async t => {
  if (process.platform !== 'win32') return t.skip('Windows reader')
  const { importMedia } = require('../src/media-import')
  const fs = require('node:fs')
  const path = require('node:path')
  const file = path.join(require('node:os').tmpdir(), 'tapbeak-' + process.pid + '.mp4')
  fs.writeFileSync(file, 'not a recording', { flag: 'wx' })
  t.after(() => fs.unlinkSync(file))
  const run = name => importMedia(name, {}, () => {}, new AbortController().signal)
  for (const path of ['https://example.com/file.mp4', '\\\\server\\folder\\file.wav', 'file.mp3', 'C:\\file.txt']) {
    await assert.rejects(run(path), { code: 'local' })
  }
  await assert.rejects(run(file), { code: 'format' })
  assert.equal(fs.readFileSync(file, 'utf8'), 'not a recording')
})
