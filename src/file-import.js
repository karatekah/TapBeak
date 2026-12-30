const { app, dialog } = require('electron')
const path = require('node:path')
const { extensions, importMedia } = require('./media-import')
const { checkRecognition } = require('./transcriber')

// Only the main process sees the chosen path. An import has no typing target,
// clipboard action, history sink or connection to the assistant.
function attachImports(window, preferences, blocked) {
  const page = window.webContents
  const spanish = app.getLocale().startsWith('es')
  let open = false
  let job

  function cancel() {
    job?.controller.abort()
    return job?.done
  }

  function close() {
    open = false
    cancel()
  }

  page.on('did-start-loading', close)
  page.on('render-process-gone', close)
  window.on('closed', close)
  page.ipc.on('import:open', (_, value) => {
    if (value === true) open = true
    else close()
  })
  page.ipc.on('import:cancel', cancel)

  function send(event) {
    if (open && !page.isDestroyed()) page.send('import:update', event)
  }

  async function processFile(file, settings, signal) {
    let result
    try {
      const { ready, error } = await checkRecognition(settings.model)
      if (ready) {
        await importMedia(file, settings, data => send({ phase: 'progress', ...data }), signal)
        result = { phase: 'done' }
      } else result = { phase: 'error', error }
    } catch (error) {
      const known = ['format', 'local', 'empty', 'audio', 'setup', 'decoder']
      result = { phase: 'error', error: known.includes(error.code) ? error.code : 'engine' }
    }
    job = undefined
    send(signal.aborted ? { phase: 'cancelled' } : result)
  }

  page.ipc.handle('import:file', async () => {
    if (!open || job || blocked()) return { error: 'busy' }
    const controller = new AbortController()
    job = { controller }
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog(window, {
        title: spanish ? 'Importar audio o vídeo' : 'Import audio or video',
        properties: ['openFile', 'dontAddToRecent'],
        filters: [{ name: spanish ? 'Audio y vídeo' : 'Audio and video', extensions }]
      })
      if (canceled || !filePaths.length || controller.signal.aborted) return { cancelled: true }
      const file = filePaths[0]
      job.done = processFile(file, preferences(), controller.signal)
      return { name: path.basename(file) }
    } finally {
      if (!job?.done) job = undefined
    }
  })

  return { get active() { return open || Boolean(job) }, cancel }
}

module.exports = { attachImports }
