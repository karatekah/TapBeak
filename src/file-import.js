const { app, dialog } = require('electron')
const path = require('node:path')
const { Readable } = require('node:stream')
const { extensions, importMedia, transcribeMedia } = require('./media-import')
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
    job?.input?.destroy()
    return job?.done
  }

  function close() {
    open = false
    cancel()
    job = undefined
  }

  page.on('did-start-loading', close)
  page.on('render-process-gone', close)
  window.on('closed', close)
  page.ipc.on('import:open', (_, value) => {
    if (value === true) open = true
    else close()
  })
  page.ipc.on('import:cancel', cancel)

  function send(current, event) {
    if (open && current === job && !page.isDestroyed()) {
      page.send(current.meeting ? 'meeting:update' : 'import:update', event)
    }
  }

  function protectMic(event) {
    if (!job?.input || job.input.destroyed || job.stopped) return
    event.preventDefault()
    if (window.isMinimized()) window.restore()
    window.show()
    send(job, { phase: 'deferred' })
  }
  window.on('close', protectMic)
  app.on('before-quit', protectMic)

  async function processSource(current, file, settings) {
    const { signal } = current.controller
    const progress = data => send(current, { phase: 'progress', ...data })
    let result
    try {
      if (file) await importMedia(file, settings, progress, signal)
      else await transcribeMedia(current.input, settings, progress, signal)
      result = { phase: 'done' }
    } catch (error) {
      const known = ['format', 'local', 'empty', 'audio', 'setup', 'decoder', 'speakers']
      result = { phase: 'error', error: known.includes(error.code) ? error.code : 'engine' }
    }
    current.input?.destroy()
    send(current, signal.aborted ? { phase: 'cancelled' } : result)
    if (current === job) job = undefined
  }

  async function start(source, speakerCount) {
    if (!open || job || blocked()) return { error: 'busy' }
    const controller = new AbortController()
    const meeting = speakerCount !== undefined
    const current = job = { controller, meeting }
    try {
      const settings = { ...preferences(), meeting, speakerCount }
      const { ready, error } = await checkRecognition(settings.model)
      if (controller.signal.aborted) return { cancelled: true }
      if (!ready) return { error: error || 'setup' }
      if (source === 'mic') {
        current.input = new Readable({ read() {} })
        // Same PCM format as MediaReader, with an unknown duration.
        current.input.push(Buffer.alloc(8))
        current.done = processSource(current, null, settings)
        return { microphoneId: settings.microphoneId }
      }
      const { canceled, filePaths } = await dialog.showOpenDialog(window, {
        title: spanish ? 'Importar audio o vídeo' : 'Import audio or video',
        properties: ['openFile', 'dontAddToRecent'],
        filters: [{ name: spanish ? 'Audio y vídeo' : 'Audio and video', extensions }]
      })
      if (canceled || !filePaths.length || controller.signal.aborted) return { cancelled: true }
      const file = filePaths[0]
      current.done = processSource(current, file, settings)
      return { name: path.basename(file) }
    } finally {
      if (current === job && !current.done) job = undefined
    }
  }

  page.ipc.handle('import:file', () => start('file'))
  page.ipc.handle('meeting:start', (_, source, count) => {
    if (!['file', 'mic'].includes(source) || !Number.isInteger(count) || count < 0 || count > 6) {
      return { error: 'speakers' }
    }
    return start(source, count)
  })
  page.ipc.on('meeting:audio', (_, samples) => {
    if (!job?.input || job.stopped || job.input.destroyed) return
    // Bound pending audio on machines slower than real time. Never spill raw
    // samples to disk or silently skip part of a conversation.
    if (!(samples instanceof Int16Array) || samples.length > 4096 || job.input.readableLength > 128 * 1024 * 1024) {
      send(job, { phase: 'error', error: 'limit' })
      cancel()
      job = undefined
      return
    }
    job.input.push(Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength))
    if (!job.draining && job.input.readableLength >= 64 * 1024 * 1024) {
      job.draining = true
      send(job, { phase: 'backlog' })
    }
  })
  page.ipc.on('meeting:stop', () => {
    if (!job?.input || job.stopped || job.input.destroyed) return
    job.stopped = true
    job.input.push(null)
  })

  return { get active() { return open || Boolean(job) }, cancel }
}

module.exports = { attachImports }
