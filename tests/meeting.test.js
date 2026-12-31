const test = require('node:test')
const assert = require('node:assert/strict')
const { assignTurns } = require('../src/meeting')
const { transcribeMedia } = require('../src/media-import')

test('a sentence ending in a long pause stays with its speaker, including a final zero-length word', () => {
  const words = [
    { startMs: 50, endMs: 1000, text: 'A' },
    { startMs: 1000, endMs: 1820, text: 'library.' },
    { startMs: 1820, endMs: 2400, text: 'Which' },
    { startMs: 2400, endMs: 2400, text: 'one?' }
  ]
  const speech = [{ startMs: 30, endMs: 1010, speaker: 2 }, { startMs: 1740, endMs: 2400, speaker: 1 }]
  const turns = assignTurns(words, speech, 2400, 1)
  assert.deepEqual(turns.map(t => [t.speaker, t.text]), [[2, 'A library.'], [1, 'Which one?']])
  assert.ok(turns[0].endMs <= turns[1].startMs)
  assert.deepEqual(turns.map(t => t.startMs), [30, 1740])
  assert.equal(turns[1].endMs, 2400)
})

test('an unknown-length microphone session keeps every block and applies the dictionary locally', async () => {
  const bytes = Buffer.alloc(8 + 32000 * 35, 1)
  bytes.fill(0, 0, 8)
  const cues = []
  let total = 0
  await transcribeMedia([bytes], {
    meeting: true, speakerCount: 1, dictionary: [{ heard: 'tap beak', written: 'TapBeak' }]
  }, data => {
    if (data.segment) cues.push(data.segment)
  }, new AbortController().signal, async audio => {
    total += audio.length
    return [{ startMs: 0, endMs: 500, text: 'tap beak' }]
  })
  assert.equal(total, 35 * 16000)
  assert.deepEqual(cues.map(t => [t.startMs, t.speaker, t.text]), [[0, 1, 'TapBeak'], [28000, 1, 'TapBeak']])
})

test('cancelling a meeting interrupts voice analysis and emits no transcript', async () => {
  const controller = new AbortController()
  const input = Buffer.alloc(32000 * 30 + 8, 48)
  input.fill(0, 0, 8)
  const events = []
  const operation = transcribeMedia([input], { meeting: true },
    event => events.push(event), controller.signal)
  setImmediate(() => controller.abort())
  await assert.rejects(operation, { name: 'AbortError' })
  assert.ok(!events.some(event => event.segment))
})
