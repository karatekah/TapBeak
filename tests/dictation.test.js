const test = require('node:test')
const assert = require('node:assert/strict')
const { createDictation } = require('../src/dictation')

test('the stop shortcut cannot redirect the current phrase to a new field', async () => {
  let focus = 'first'
  let target
  const fields = { first: '', second: '' }
  const input = {
    async capture() {
      target = focus
      return true
    },
    async insert(text) {
      if (target !== focus) return false
      fields[focus] += text
      return true
    },
    clear() { target = undefined }
  }
  const dictation = createDictation(input, async () => 'Buenos días.')
  dictation.start(true)
  focus = 'second'
  dictation.start(true)
  assert.deepEqual(await dictation.finish(), { text: 'Buenos días.', delivery: 'manual' })
  assert.deepEqual(fields, { first: '', second: '' })

  dictation.reset()
  dictation.start(true)
  assert.equal((await dictation.finish()).delivery, 'sent')
  assert.deepEqual(fields, { first: '', second: 'Buenos días.' })
})

test('an unavailable Windows helper never discards a finished transcript', async () => {
  const input = {
    capture: async () => true,
    insert: async () => { throw new Error('Helper closed') }
  }
  const dictation = createDictation(input, async () => 'Mañana.')
  dictation.start(true)
  assert.deepEqual(await dictation.finish(), { text: 'Mañana.', delivery: 'manual' })
})

test('a delayed transcript cannot use a later recording’s destination', async () => {
  const pending = Promise.withResolvers()
  const output = []
  const input = {
    capture: async () => true,
    insert: async text => { output.push(text); return true },
    clear() {}
  }
  const dictation = createDictation(input, () => pending.promise)
  dictation.start(true)
  const first = dictation.finish()
  dictation.reset()
  dictation.start(true)
  pending.resolve('Anterior')
  assert.equal((await first).delivery, 'manual')
  assert.deepEqual(output, [])
})

test('button recordings stay in the editor even when stopped by shortcut', async () => {
  const dictation = createDictation({}, async () => 'Solo local.')
  dictation.start(false)
  dictation.start(true)
  assert.deepEqual(await dictation.finish(), { text: 'Solo local.' })
})

test('the first command selects the recognition model for the entire take', async () => {
  const dictation = createDictation({}, async (_, options) => options.model)
  dictation.start(false, { model: 'tiny' })
  dictation.start(false, { model: 'base' })
  assert.equal((await dictation.finish()).text, 'tiny')
  dictation.reset()
  dictation.start(false, { model: 'small' })
  assert.equal((await dictation.finish()).text, 'small')
})

const enhanced = { improveText: true, textModel: 'editor:latest' }

test('a recovered take exposes recognition time but delivers and saves only the final phrase', async () => {
  const sent = []
  const saved = []
  const input = { capture: async () => true, insert: async text => { sent.push(text); return true } }
  const stats = { backend: 'cpu', gpuFallback: true, elapsedMs: 2100 }
  const dictation = createDictation(input, async (_, options, report) => {
    assert.equal(options.useGpu, true)
    report(stats)
    return 'hola'
  }, async () => 'Hola.', { append: async text => saved.push(text) })
  dictation.start(true, { ...enhanced, historyEnabled: true, useGpu: true })
  dictation.start(false, { useGpu: false })
  assert.deepEqual(await dictation.finish(), {
    text: 'Hola.', original: 'hola', recognition: stats, delivery: 'sent'
  })
  assert.deepEqual(sent, ['Hola.'])
  assert.deepEqual(saved, ['Hola.'])
})

test('a multiline email is kept for manual copy without sending line breaks to another app', async () => {
  let attempted = false
  const input = { capture: async () => true, insert: async () => { attempted = true; return true } }
  const email = 'Hola, Ana.\nLa reunión es mañana.'
  const dictation = createDictation(input, async () => 'ana la reunión es mañana', async () => email)
  dictation.start(true, { ...enhanced, writingMode: 'Correo' })
  assert.deepEqual(await dictation.finish(), {
    text: email, original: 'ana la reunión es mañana', delivery: 'manual'
  })
  assert.equal(attempted, false)
})

test('personal vocabulary applies whole phrases once, before delivery, with a recoverable original', async () => {
  const sent = []
  const raw = 'Una TASA  de café. Tasa de interés. ¡Tap Beak! Tapita, C++, a.b y axb.'
  const expected = 'Una taza de café. Tasa de interés. ¡TapBeak! Tapita, C plus plus, $& y axb.'
  const input = { capture: async () => true, insert: async text => { sent.push(text); return true } }
  const dictation = createDictation(input, async () => raw)
  dictation.start(true, { dictionary: [
    { heard: 'tap', written: 'click' },
    { heard: 'tap beak', written: 'TapBeak' },
    { heard: 'tapbeak', written: 'no cascade' },
    { heard: 'tasa de café', written: 'taza de café' },
    { heard: 'C++', written: 'C plus plus' },
    { heard: 'a.b', written: '$&' }
  ] })
  const result = await dictation.finish()
  assert.equal(result.text, expected)
  assert.equal(result.original, raw)
  assert.deepEqual(sent, [expected])
})

test('direct dictation and silence skip text processing entirely', async () => {
  let calls = 0
  const dictation = createDictation({}, async text => text, async () => { calls++ })
  dictation.start(false, { ...enhanced, improveText: false })
  assert.deepEqual(await dictation.finish('Eh, hola'), { text: 'Eh, hola' })
  dictation.reset()
  dictation.start(false, enhanced)
  assert.deepEqual(await dictation.finish(''), { text: '' })
  assert.equal(calls, 0)
})

test('word boundaries include accents, digits and connectors, and the dictionary works without Ollama', async () => {
  const settings = { ...enhanced, dictionary: [{ heard: 'café', written: 'Coffee' }] }
  const raw = 'CAFÉ, café2, décafé, café_noir y cafe\u0301.'
  const dictation = createDictation({}, async () => raw, async () => { throw new Error('offline') })
  dictation.start(false, settings)
  const result = await dictation.finish()
  assert.equal(result.text, 'Coffee, café2, décafé, café_noir y Coffee.')
  assert.equal(result.original, raw)
  assert.equal(result.fallback, true)
})

test('vocabulary is applied to the AI result without losing the raw phrase', async () => {
  const raw = 'eh tap beak'
  const dictation = createDictation({}, async () => raw, async text => {
    assert.equal(text, raw)
    return 'Tap beak.'
  })
  dictation.start(false, { ...enhanced, dictionary: [{ heard: 'tap beak', written: 'TapBeak' }] })
  const result = await dictation.finish()
  assert.equal(result.text, 'TapBeak.')
  assert.equal(result.original, raw)
})

test('only the new phrase goes to the selected editor and Windows receives its result once', async () => {
  const messages = []
  const sent = []
  const input = {
    capture: async () => true,
    insert: async text => { sent.push(text); return true }
  }
  const dictation = createDictation(input, async () => 'eh hola', async (text, options) => {
    messages.push([text, options.textModel])
    return 'Hola.'
  })
  dictation.start(true, enhanced)
  dictation.start(false, { improveText: false })
  assert.deepEqual(await dictation.finish(), { text: 'Hola.', original: 'eh hola', delivery: 'sent' })
  assert.deepEqual(messages, [['eh hola', 'editor:latest']])
  assert.deepEqual(sent, ['Hola.'])
})

test('an unavailable editor or empty reply preserves the exact transcript for manual recovery', async () => {
  for (const improve of [async () => { throw new Error('timeout') }, async () => '  ']) {
    const input = { capture: async () => false }
    const dictation = createDictation(input, async () => '¡Ah, sí!', improve)
    dictation.start(true, enhanced)
    assert.deepEqual(await dictation.finish(), { text: '¡Ah, sí!', fallback: true, delivery: 'manual' })
  }
})

test('a delayed correction cannot be inserted into a new destination', { timeout: 2000 }, async () => {
  const pending = Promise.withResolvers()
  const started = Promise.withResolvers()
  const sent = []
  const input = {
    capture: async () => true,
    insert: async text => { sent.push(text); return true },
    clear() {}
  }
  const dictation = createDictation(input, async () => 'hola', async () => {
    started.resolve()
    return pending.promise
  })
  dictation.start(true, enhanced)
  const first = dictation.finish()
  await started.promise
  dictation.reset()
  dictation.start(true, enhanced)
  pending.resolve('Hola.')
  assert.equal((await first).delivery, 'manual')
  assert.deepEqual(sent, [])
})
