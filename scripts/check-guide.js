const { app, globalShortcut } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')

// Two fresh Windows profiles. Never register keys, write to other windows or use a real mic.
const spanish = process.argv.includes('--spanish')
const locale = spanish ? 'es-PE' : 'en-US'
const folder = path.resolve('.local', 'desktop-test', 'guide-' + locale)
const file = path.join(folder, 'preferences.json')
fs.mkdirSync(folder, { recursive: true })
fs.rmSync(file, { force: true })
app.setPath('userData', folder)
app.setPath('sessionData', folder)
app.commandLine.appendSwitch('lang', locale)
app.commandLine.appendSwitch('use-fake-device-for-media-stream')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.getPreferredSystemLanguages = () => [locale]
const bindings = new Map()
globalShortcut.register = (key, callback) => {
  if (key === 'Control+Alt+F8') return false
  bindings.set(key, callback)
  return true
}
globalShortcut.unregister = key => bindings.delete(key)
let captures = 0
require('../src/windows').openInput = () => ({
  capture: async () => { captures++; return false },
  clear() {}, close() {}
})
let takes = 0
require('../src/transcriber').transcribe = async (_, options) => {
  assert.equal(options.language, 'pt')
  takes++
  return 'Bom dia.'
}

async function check(window) {
  const page = window.webContents
  const run = code => page.executeJavaScript(code, true)
  async function until(code) {
    for (let i = 0; i < 80; i++) {
      if (await run(code)) return
      await delay(100)
    }
    assert.fail('Timeout: ' + code)
  }
  await until('!openSettings.disabled')
  assert.ok(await run('!!document.querySelector("#welcome:not([hidden])") && !settings.hidden'))
  assert.equal(await run('language.value'), spanish ? 'es' : 'en')
  assert.equal(await run('document.documentElement.lang'), spanish ? 'es' : 'en')
  assert.equal(await run('document.activeElement.id'), 'language')
  assert.equal(fs.existsSync(file), false)
  const hotkey = () => bindings.get('Control+Shift+Space')()
  hotkey()
  await delay(150)
  assert.ok(await run('!settings.hidden && !record.classList.contains("recording")'))
  if (spanish) {
    await run('cancelSettings.click()')
    await until('settings.hidden && !editor.hidden && practice.hidden')
    assert.equal(JSON.parse(fs.readFileSync(file)).language, 'es')
  } else {
    await run('language.value = "pt"; modifiers.value = "Control+Alt"; key.value = "F8"; saveSettings.click()')
    await until('!!settingsError.textContent')
    assert.ok(!fs.existsSync(file))
    await run('resetShortcut.click(); saveSettings.click()')
    await until('!practice.hidden && !editor.hidden')
    await run('backGuide.click()')
    await until('!settings.hidden && language.value === "pt"')
    await run('saveSettings.click()')
    await until('!practice.hidden && !editor.hidden')
    hotkey()
    await until('record.classList.contains("recording") && micLevel.value > 0')
    await run('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))')
    await until('!practice.hidden && !record.classList.contains("recording") && micLevel.value === 0')
    assert.equal(takes, 0)
    hotkey()
    await until('record.classList.contains("recording") && micLevel.value > 0')
    await delay(450)
    hotkey()
    await until('practice.hidden && transcript.value === "Bom dia."')
    assert.equal(takes, 1)
    assert.equal(await run('document.activeElement.id'), 'transcript')
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /Bom dia/)
  }
  assert.equal(captures, 0)
  const loaded = new Promise(resolve => page.once('did-finish-load', resolve))
  page.reload()
  await loaded
  await until('!openSettings.disabled')
  assert.ok(await run('welcome.hidden && practice.hidden && settings.hidden && !editor.hidden'))
  await run('openRecognition.click()')
  assert.equal(await run('language.value'), spanish ? 'es' : 'pt')
  console.log('PASS', locale, spanish ? 'skip, restart and language' :
    'shortcut conflict, back, live level, cancellation, local-only first phrase and restart')
  app.quit()
}

app.on('browser-window-created', (_, window) => {
  window.setFocusable(false)
  window.setSkipTaskbar(true)
  window.setOpacity(0)
  window.webContents.once('did-finish-load', () => {
    if (!window.webContents.getURL().endsWith('/index.html')) return
    check(window).catch(error => {
      console.error(error)
      app.exit(1)
    })
  })
})
setTimeout(() => app.exit(1), 30000)
require('../src/main')
