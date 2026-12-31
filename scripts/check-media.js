const { app, globalShortcut, clipboard, dialog } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')

// The real Windows reader and renderer communicate through their production IPC.
// Keep the picker, hotkeys, external typing and the slow speech engine isolated.
const profile = fs.mkdtempSync(path.resolve('.local/media-check-'))
app.setPath('userData', profile)
app.setPath('sessionData', profile)
app.commandLine.appendSwitch('use-fake-device-for-media-stream')
const prefs = {
  language: 'es', shortcut: 'Control+Shift+Space', assistantShortcut: true, autoInsert: true,
  historyEnabled: true, improveText: true, textModel: 'local:latest',
  dictionary: [{ heard: 'tap beak', written: 'TapBeak' }]
}
fs.writeFileSync(path.join(profile, 'preferences.json'), JSON.stringify(prefs))
const file = path.join(profile, 'Ensayo de audio.wav')
const wav = Buffer.alloc(44 + 32000 * 34, 1)
wav.write('RIFF')
wav.writeUInt32LE(wav.length - 8, 4)
wav.write('WAVEfmt ', 8)
for (const [pos, val] of [[16, 16], [24, 16000], [28, 32000], [40, wav.length - 44]]) wav.writeUInt32LE(val, pos)
for (const [pos, val] of [[20, 1], [22, 1], [32, 2], [34, 16]]) wav.writeUInt16LE(val, pos)
wav.write('data', 36)
fs.writeFileSync(file, wav)
const keys = new Map()
globalShortcut.register = (key, fn) => { keys.set(key, fn); return true }
let picked = false
dialog.showOpenDialog = async () => picked ? { filePaths: [file] } : { canceled: true, filePaths: [] }
const external = []
clipboard.writeText = () => external.push('copy')
global.fetch = async () => { external.push('network'); throw new Error('Offline') }
require('../src/windows').openInput = () => ({
  capture: async () => external.push('capture'),
  insert: async () => external.push('insert'),
  clear() {}, close() {}
})
let waiting = false
let cancel = true
require('../src/transcriber').transcribe = async (_, options) => {
  if (!options.timestamps) return 'Dictado local'
  if (cancel) {
    waiting = true
    return new Promise((_, reject) => options.signal.addEventListener('abort', () => {
      waiting = false
      reject(options.signal.reason)
    }, { once: true }))
  }
  return [{ startMs: 500, endMs: 2000, text: 'tap beak' }]
}

async function check(window) {
  const run = code => window.webContents.executeJavaScript(code, true)
  const wait = async condition => {
    for (let i = 0; i < 120; i++) {
      if (await run(condition)) return
      await delay(75)
    }
    assert.fail('Timed out waiting for ' + condition)
  }
  await wait('!openSettings.disabled')
  await run('transcript.value="Draft";openImport.click()')
  await wait('!openImport.disabled && !importDialog.open')
  picked = true
  await run('openImport.click()')
  await wait('importDialog.open && !cancelImport.hidden')
  for (let i = 0; !waiting && i < 100; i++) await delay(50)
  assert.ok(waiting)
  for (const callback of keys.values()) callback()
  await run('cancelImport.click()')
  await wait('!importDialog.open && !openImport.disabled')
  assert.ok(!waiting)
  assert.ok(await run('transcript.value === "Draft" && !assistantDialog.open'))
  cancel = false
  await run('openImport.click()')
  await wait('importDialog.open && !appendImport.hidden')
  assert.equal(await run('importFileName.textContent'), path.basename(file))
  assert.equal(await run('importText.value'), '[00:00:00] TapBeak\n[00:00:28] TapBeak')
  for (const callback of keys.values()) callback()
  assert.equal(await run('transcript.value'), 'Draft')
  await run('importText.value += "!";appendImport.click()')
  assert.equal(await run('transcript.value'), 'Draft\n[00:00:00] TapBeak\n[00:00:28] TapBeak!')
  assert.deepEqual(external, [])
  assert.ok(!fs.existsSync(path.join(profile, 'history.bin')))
  assert.deepEqual(fs.readFileSync(file), wav)
  console.log('PASS cancel picker and recognition, shortcut isolation, review, dictionary, append and privacy')
  const draft = await run('transcript.value')
  await run('openMeeting.click();speakerCount.value="1";recordMeeting.click()')
  await wait('!stopMeeting.hidden || meetingStatus.classList.contains("error")')
  assert.ok(await run('!stopMeeting.hidden'), await run('meetingStatus.textContent'))
  for (const callback of keys.values()) callback()
  window.close()
  await delay(1800)
  assert.ok(await run('meetingDialog.open && !stopMeeting.hidden && !assistantDialog.open'))
  await run('stopMeeting.click()')
  await wait('!discardMeeting.hidden')
  assert.equal(await run('meetingTurns.querySelector("textarea")?.value'), 'TapBeak', await run('meetingStatus.textContent'))
  await run('discardMeeting.click()')
  assert.equal(await run('transcript.value'), draft)
  assert.deepEqual(external, [])
  assert.ok(!fs.existsSync(path.join(profile, 'history.bin')))
  console.log('PASS meeting capture, protected close, shortcut isolation, stop, dictionary and discard')
  await run('record.click()')
  await wait('record.classList.contains("recording") && openImport.disabled')
  await run('document.dispatchEvent(new KeyboardEvent("keydown", {key:"Escape"}))')
  await wait('!openImport.disabled')
  console.log('PASS microphone dictation is available after import')
  app.quit()
}

app.on('browser-window-created', (_, window) => {
  window.setFocusable(false)
  window.setSkipTaskbar(true)
  window.setOpacity(0)
  window.webContents.once('did-finish-load', () => {
    if (!window.webContents.getURL().endsWith('/index.html')) return
    check(window).catch(error => { console.error(error); app.exit(1) })
  })
})
app.on('will-quit', () => fs.rmSync(file, { force: true }))
setTimeout(() => app.exit(1), 45000)
require('../src/main')
