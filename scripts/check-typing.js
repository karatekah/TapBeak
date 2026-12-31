const { app, BrowserWindow } = require('electron')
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

  const insert = () => execFile(path.resolve('.local/windows-test.exe'), [String(process.pid)],
    { windowsHide: true, timeout: 5000 })
  for (const id of ['field', 'chat']) {
    await run(`document.getElementById('${id}').focus()`)
    await insert()
    const read = () => run(`document.getElementById('${id}').value ?? document.getElementById('${id}').innerText`)
    for (let i = 0; i < 30 && (await read()).trim() !== '¡Hola!'; i++) await delay(30)
    assert.equal((await read()).trim(), '¡Hola!')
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
