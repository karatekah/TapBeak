const { app, shell } = require('electron')
const { spawnSync } = require('node:child_process')
const path = require('node:path')
const { createUpdater, releases } = require('./updates')

function launch(file, digest) {
  const helper = path.join(__dirname, '..', '.local', 'apply-update.exe')
  const result = spawnSync(helper, [file, digest, String(process.pid)], {
    windowsHide: true, stdio: 'ignore', timeout: 60000
  })
  if (result.status !== 0) console.error('TapBeak could not verify or launch the update')
}

function attachUpdates(window, settings, busy) {
  const page = window.webContents
  const local = process.env.LOCALAPPDATA
  // An extracted copy or a development checkout must not update a different installation.
  const installed = Boolean(app.isPackaged && local && process.platform === 'win32' &&
    path.relative(path.join(local, 'Programs', 'TapBeak', 'TapBeak.exe'), process.execPath) === '')
  const updater = createUpdater({
    version: require('../package.json').version,
    directory: installed && path.join(local, 'TapBeak', 'Updates'),
    launch,
    notify(state) {
      if (!page.isDestroyed()) page.send('updates:status', { ...state, installed })
    }
  })
  const status = () => ({ ...updater.status(), installed })
  page.ipc.handle('updates:get', status)
  page.ipc.handle('updates:manual', () => shell.openExternal(releases))
  page.ipc.handle('updates:enable', (_, enabled) => {
    if (!installed) throw new Error('Updates require an installed copy')
    updater.enable(settings.setAutoUpdates(enabled))
    return status()
  })
  page.ipc.handle('updates:check', () => {
    updater.check()
    return status()
  })

  if (installed && settings.get().autoUpdates) updater.enable(true)
  const timer = setInterval(() => updater.check(), 24 * 60 * 60 * 1000)
  timer.unref()

  function defer(event) {
    if (window.isDestroyed() || !busy() || updater.status().phase !== 'ready') return
    event.preventDefault()
    if (window.isMinimized()) window.restore()
    window.show()
    page.send('updates:deferred')
  }

  app.on('before-quit', defer)
  window.on('close', event => {
    if (!settings.get().closeToTray) defer(event)
  })
  app.once('will-quit', () => {
    clearInterval(timer)
    updater.installOnQuit(busy())
  })
  return updater
}

module.exports = { attachUpdates }
