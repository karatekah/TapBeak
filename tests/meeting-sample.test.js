const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { spawnSync } = require('node:child_process')
const { importMedia } = require('../src/media-import')

test('a two-voice meeting keeps its speakers, times and words across recognition windows', async t => {
  if (process.platform !== 'win32') return t.skip('Windows speech synthesis')
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tapbeak-meeting-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  const file = path.join(directory, 'meeting.wav')
  const build = spawnSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-File', path.resolve('scripts/meeting-sample.ps1'), '-OutputPath', file
  ], { windowsHide: true, timeout: 120000, encoding: 'utf8' })
  if (build.status === 2) return t.skip('Install the Microsoft David and Zira desktop voices')
  assert.equal(build.status, 0, build.error?.message || build.stderr)
  // The reference is measured from each synthesized utterance before the file is decoded.
  const reference = JSON.parse(fs.readFileSync(path.join(directory, 'meeting.json'), 'utf8'))
  assert.ok(reference.length >= 8 && reference.at(-1).startMs > 29000)
  const segments = []
  await importMedia(file, {
    language: 'en', model: 'base', useGpu: false, dictionary: [], meeting: true, speakerCount: 2
  }, event => {
    if (event.segment) segments.push(event.segment)
  }, new AbortController().signal)

  const report = segments.map(s => [s.startMs, s.endMs, s.speaker, s.text].join(' ')).join('\n')
  let end = 0
  for (const cue of segments) {
    assert.ok([1, 2].includes(cue.speaker), report)
    assert.ok(cue.startMs >= end && cue.endMs > cue.startMs, report)
    end = cue.endMs
  }
  assert.ok(end <= reference.at(-1).endMs + 1, report)
  // Permit a turn to be split or neighboring same-voice turns to be combined.
  for (const turn of reference) {
    const word = new RegExp('\\b' + turn.keyword + '\\b', 'i')
    const matches = segments.filter(cue => word.test(cue.text))
    const details = turn.keyword + '\n' + report
    assert.equal(matches.length, 1, details)
    const [cue] = matches
    assert.equal(cue.speaker, turn.speaker, details)
    assert.ok(cue.startMs < turn.endMs && cue.endMs > turn.startMs, details)
  }
})
