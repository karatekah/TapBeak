const { app, BrowserWindow, clipboard } = require('electron')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { promisify } = require('node:util')
const { setTimeout: delay } = require('node:timers/promises')
const execFile = promisify(require('node:child_process').execFile)

const profile = path.resolve('.local/desktop-test/typing')
fs.mkdirSync(profile, { recursive: true })
app.setPath('userData', profile)

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 460, height: 220 })
  const run = expression => win.webContents.executeJavaScript(expression)
  const html = `<title>TapBeak input test · Keep this window focused</title>
    <textarea id="field"></textarea>
    <div id="chat" contenteditable="true" style="border:1px solid"><p><br></p></div>
    <div id="group" tabindex="0">Read only</div>`
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  win.focus()
  for (let i = 0; i < 50 && !win.isFocused(); i++) await delay(100)
  assert.ok(win.isFocused(), 'Chromium test window must own focus')

  await run(`window.pastes = 0; window.enters = 0
    document.addEventListener('paste', () => window.pastes++)
    document.addEventListener('keydown', e => { if (e.key === 'Enter') window.enters++ })`)
  const insert = () => execFile(path.resolve('.local/windows-test.exe'), [String(process.pid)],
    { windowsHide: true, timeout: 5000 })
  const formats = () => Promise.all(['text/plain', 'text/html', 'image/png'].map(type => clipboard.has(type)))
  for (const id of ['field', 'chat']) {
    await run(`window.pastes = 0; document.getElementById('${id}').focus()`)
    const previous = await formats()
    assert.ok(await run(`document.hasFocus() && document.activeElement.id === '${id}'`),
      'test field must have focus before dictation')
    await insert()
    const read = () => run(`document.getElementById('${id}').value ?? document.getElementById('${id}').innerText`)
    for (let i = 0; i < 30 && (await read()).trim() !== '¡Hola!'; i++) await delay(30)
    assert.ok((await read()).trim() === '¡Hola!', 'only the new phrase appears')
    assert.equal(await run('window.pastes'), 1, 'one system paste')
    assert.equal(await run('window.enters'), 0, 'never submit a message')
    assert.deepEqual(await formats(), previous)
    console.log('PASS Chromium', id, 'receives the phrase once')
  }
  await run('document.getElementById("group").focus()')
  await assert.rejects(insert(), { code: 1 })
  assert.ok(await run('document.hasFocus() && document.activeElement.id === "group"'))
  console.log('PASS Chromium non-editable group rejects typing')
  app.quit()
}).catch(error => {
  console.error(error)
  app.exit(1)
})
