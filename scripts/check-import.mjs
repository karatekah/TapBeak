import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { launch } from './check-launch.mjs'
import { checkMeeting } from './check-meeting.mjs'

// Substitute external interfaces only in the disposable extraction. All paths
// come from the test operator. No test switches are shipped with the app.
export async function checkImport(root, folder) {
  const audio = process.env.SPEECH_TEST_WAV
  const video = process.env.SPEECH_TEST_VIDEO
  const meeting = process.env.SPEECH_TEST_MEETING
  const files = [audio, video].filter(Boolean).map(file => path.resolve(file))
  if (!files.length && !meeting) return
  assert.equal(path.dirname(folder), path.resolve('.local'))
  assert.match(path.basename(folder), /^installer-test-[A-Za-z0-9]{6}$/)
  assert.equal(root, path.join(folder, 'Programs', 'TapBeak'))
  const main = path.join(root, 'resources/app/src/main.js')
  const original = fs.readFileSync(main)
  const profile = path.join(folder, 'import-profile')
  fs.mkdirSync(profile)
  const prefs = path.join(profile, 'preferences.json')
  fs.writeFileSync(prefs, JSON.stringify({
    shortcut: '', language: 'es', useGpu: process.env.SPEECH_REQUIRE_GPU === '1',
    historyEnabled: true, autoInsert: false
  }))
  function prepare(choices, hooks = '') {
    const picker = 'const fixtures = ' + JSON.stringify(choices) + '\n' +
      'require("electron").dialog.showOpenDialog = async () => ({ filePaths: [fixtures.shift()] })\n'
    fs.writeFileSync(main, Buffer.concat([Buffer.from(picker + hooks), original]))
  }
  try {
    if (meeting) await checkMeeting(root, folder, path.resolve(meeting), prepare)
    if (!files.length) return
    prepare([files.at(-1), ...files])
    await launch(root, profile, null, false, async (run, wait) => {
      await run('transcript.value = "Draft"; openImport.click()')
      await wait(() => run('importDialog.open && !!importTime.textContent'), 'media reader')
      await delay(200)
      await run('cancelImport.click()')
      await wait(() => run('!importDialog.open && !openImport.disabled'), 'cancel import')
      assert.equal(await run('transcript.value'), 'Draft')
      for (const file of files) {
        await run('openImport.click()')
        await wait(() => run('importDialog.open && !discardImport.hidden'), 'review', 180000)
        assert.equal(await run('importFileName.textContent'), path.basename(file))
        assert.ok(await run('!appendImport.hidden && !importText.readOnly'), await run('importStatus.textContent'))
        assert.equal(await run('transcript.value'), 'Draft')
        const value = await run('importText.value')
        const stamps = value.split('\n').map(line => {
          assert.match(line, /^\[\d{2,}:\d\d:\d\d\] \S/)
          return line.slice(1, line.indexOf(']')).split(':').reduce((s, n) => s * 60 + Number(n), 0)
        })
        assert.deepEqual(stamps, stamps.toSorted((a, b) => a - b))
        if (file === files.at(-1) && video) {
          assert.ok(stamps.at(-1) >= 22, 'Use a test video with speech beyond the first block')
        }
        if (file === files.at(-1)) {
          await run('importText.value += "!"; appendImport.click()')
          assert.equal(await run('transcript.value'), 'Draft\n' + value + '!')
        } else await run('discardImport.click()')
        assert.ok(!fs.existsSync(path.join(profile, 'history.bin')))
        console.log('PASS packaged import', path.extname(file), stamps.length, 'segments at', stamps.join(', '), 's')
      }
      assert.ok(await run('!record.disabled && !importDialog.open'))
      await run('record.click()')
      await wait(() => run('record.classList.contains("recording")'), 'microphone after import')
      await run('document.dispatchEvent(new KeyboardEvent("keydown", {key:"Escape"}))')
      await wait(() => run('!openImport.disabled'), 'cancel microphone')
      console.log('PASS packaged cancellation, review, local-only append, history isolation and microphone reuse')
    })
  } finally {
    fs.writeFileSync(main, original)
  }
}
