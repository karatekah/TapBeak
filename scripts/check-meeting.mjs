import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { launch } from './check-launch.mjs'

// Only the temporary copy of main.js gets these guards. Fail on any attempt
// to send meeting content outside the editor, even with auto-insert enabled.
function isolate(marker) {
  const attempted = action => require('node:fs').appendFileSync(marker, action + '\n')
  require('electron').clipboard.writeText = () => attempted('clipboard')
  require('./windows').openInput = () => ({
    capture: async () => attempted('capture'),
    insert: async () => attempted('insert'),
    clear() {}, close() {}
  })
}

function verifyTurns(turns, reference) {
  const report = JSON.stringify(turns)
  let last = 0
  for (const turn of turns) {
    assert.match(turn.time, /^\d{2}:\d\d:\d\d$/)
    const seconds = turn.time.split(':').reduce((s, n) => 60 * s + Number(n), 0)
    assert.ok(seconds >= last && [1, 2].includes(turn.speaker), report)
    last = seconds
  }
  assert.ok(last >= 29, report)
  for (const { speaker, keyword } of reference) {
    const matches = turns.filter(turn => turn.text.toLowerCase().split(/\W+/).includes(keyword))
    assert.deepEqual(matches.map(turn => turn.speaker), [speaker], keyword + ' ' + report)
  }
}

// Use the WAV and matching JSON produced by scripts/meeting-sample.ps1.
export async function checkMeeting(root, folder, file, prepare) {
  const reference = JSON.parse(fs.readFileSync(path.join(path.dirname(file), path.parse(file).name + '.json'), 'utf8'))
  assert.ok(reference.length >= 8 && reference.at(-1).startMs >= 29000)
  const profile = path.join(folder, 'meeting-profile')
  fs.mkdirSync(profile)
  fs.writeFileSync(path.join(profile, 'preferences.json'), JSON.stringify({
    language: 'en', shortcut: '', historyEnabled: true, autoInsert: true, useGpu: false
  }))
  const marker = path.join(profile, 'external.txt')
  prepare([file], ';(' + isolate.toString() + ')(' + JSON.stringify(marker) + ')\n')
  await launch(root, profile, process.env.SPEECH_TEST_WAV || file, false, async (run, wait) => {
    async function ready(condition, context) {
      await wait(() => run('meetingDialog.open && (' + condition + ' || meetingStatus.classList.contains("error"))'),
        context, 180000)
      assert.ok(await run(condition), await run('meetingStatus.textContent'))
    }

    await run('transcript.value = "Draft"; openMeeting.click(); speakerCount.value = "2"; importMeeting.click()')
    await ready('!appendMeeting.hidden', 'meeting review')
    assert.equal(await run('transcript.value'), 'Draft')
    assert.equal(await run('speakerNames.querySelectorAll("input").length'), 2)
    const turns = await run(`[...meetingTurns.children].map(row => ({
      speaker: Number(row.querySelector('.turnSpeaker').value),
      text: row.querySelector('.turnText').value,
      time: row.querySelector('.turnTime').textContent
    }))`)
    verifyTurns(turns, reference)
    await run(`{
      const edit = (field, value, event = 'input') => {
        field.value = value
        field.dispatchEvent(new Event(event, { bubbles: true }))
      }
      const names = speakerNames.querySelectorAll('input')
      edit(names[0], 'Ana')
      edit(names[1], 'Luis')
      edit(meetingTurns.querySelector('.turnSpeaker'), '2', 'change')
      edit(meetingTurns.querySelector('.turnText'), 'Updated opening.')
      appendMeeting.click()
    }`)
    const lines = turns.map(({ time, speaker, text }) => '[' + time + '] ' + (speaker === 1 ? 'Ana' : 'Luis') + ': ' + text)
    lines[0] = '[' + turns[0].time + '] Luis: Updated opening.'
    const draft = ['Draft', ...lines].join('\n')
    assert.equal(await run('transcript.value'), draft)
    console.log('PASS packaged meeting, speaker continuity, renaming, per-turn corrections and append')

    // Keep the real Chromium capture path and check that each track is released.
    await run(`{
      const devices = navigator.mediaDevices
      const request = devices.getUserMedia.bind(devices)
      window.tracks = []
      devices.getUserMedia = async options => {
        const stream = await request(options)
        tracks.push(...stream.getAudioTracks())
        return stream
      }
    }`)
    for (const cancel of [false, true]) {
      await run('openMeeting.click(); speakerCount.value = "1"; recordMeeting.click()')
      await ready('!stopMeeting.hidden', 'meeting microphone')
      assert.equal(await run('tracks.at(-1).readyState'), 'live')
      if (cancel) await run('cancelMeeting.click()')
      else {
        await delay(6000)
        await run('stopMeeting.click()')
        await ready('!appendMeeting.hidden', 'microphone review')
        assert.ok(await run('speakerNames.childElementCount === 1 && meetingTurns.querySelector(".turnText").value.trim()'))
        await run('discardMeeting.click()')
      }
      await wait(() => run('!meetingDialog.open && tracks.every(t => t.readyState === "ended")'), 'release microphone')
      assert.equal(await run('transcript.value'), draft)
    }
    await run('record.click()')
    await wait(() => run('record.classList.contains("recording")'), 'dictation after meeting')
    await run('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))')
    await wait(() => run('!openMeeting.disabled && tracks.every(t => t.readyState === "ended")'), 'cancel dictation')
    assert.equal(await run('transcript.value'), draft)
  })
  assert.equal(fs.existsSync(path.join(profile, 'history.bin')), false)
  assert.equal(fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8') : '', '')
  console.log('PASS meeting microphone, stop, discard, cancellation, isolation and dictation recovery')
}
