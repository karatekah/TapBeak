function time(ms) {
  const seconds = Math.floor(ms / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':')
}

export function createImportDialog(label, transcript, messages) {
  const api = window.dictation
  const open = document.querySelector('#openImport')
  const dialog = document.querySelector('#importDialog')
  const title = document.querySelector('#importTitle')
  const filename = document.querySelector('#importFileName')
  const progress = document.querySelector('#importProgress')
  const clock = document.querySelector('#importTime')
  const text = document.querySelector('#importText')
  const status = document.querySelector('#importStatus')
  const cancel = document.querySelector('#cancelImport')
  const discard = document.querySelector('#discardImport')
  const append = document.querySelector('#appendImport')
  const errors = {
    busy: label('Finish dictating and try again.', 'Termina el dictado e inténtalo de nuevo.'),
    audio: label('This file has no audio track.', 'El archivo no tiene pista de audio.'),
    format: label('Windows could not read this file. Try a WAV, MP3 or MP4 file.',
      'Windows no pudo leer el archivo. Prueba con un WAV, MP3 o MP4.'),
    local: label('Copy the file to a local folder and select the copy.',
      'Copia el archivo a una carpeta local y elige la copia.'),
    decoder: label('Windows media components are missing. Check your optional features.',
      'Faltan componentes multimedia de Windows. Revisa las características opcionales.'),
    empty: label('No speech detected in this file.', 'No se detectó voz en el archivo.')
  }
  let phase = 'idle'
  let busy = false
  let segments = 0
  let elapsed = 0

  open.querySelector('span').textContent = label('Import', 'Importar')
  open.title = label('Import audio or video', 'Importar audio o vídeo')
  text.setAttribute('aria-label', label('Transcript with timestamps', 'Transcripción con marcas de tiempo'))
  text.placeholder = label('Text will appear here as each segment finishes.',
    'Aquí aparecerá el texto de cada segmento.')
  cancel.textContent = label('Cancel', 'Cancelar')
  append.textContent = label('Append to draft', 'Añadir al borrador')

  function close() {
    phase = 'idle'
    dialog.close()
    text.value = filename.textContent = filename.title = ''
    api.importOpen(false)
    open.disabled = busy
    open.focus()
  }

  function finish(error) {
    phase = error ? 'error' : 'review'
    title.textContent = error ? label('Import failed', 'Error al importar') : label('Review transcript', 'Revisar transcripción')
    progress.hidden = cancel.hidden = true
    discard.hidden = false
    discard.textContent = error ? label('Close', 'Cerrar') : label('Discard', 'Descartar')
    status.classList.toggle('error', Boolean(error))
    if (error) {
      text.hidden = true
      clock.textContent = ''
      status.textContent = errors[error] || messages[error] || messages.engine
      discard.focus()
      return
    }

    const count = segments === 1 ? label('1 segment', '1 segmento') : segments + label(' segments', ' segmentos')
    clock.textContent = count + ' · ' + time(elapsed)
    status.textContent = label('Edit the text before adding it to TapBeak.', 'Puedes editar el texto antes de añadirlo a TapBeak.')
    append.hidden = append.disabled = text.readOnly = false
    text.setSelectionRange(0, 0)
    text.scrollTop = 0
    text.focus()
  }

  function update({ phase: event, error, processedMs, durationMs, segment }) {
    if (phase === 'cancelling') {
      if (event !== 'progress') close()
      return
    }
    if (phase !== 'running') return
    if (event === 'cancelled') return close()
    if (event === 'error') return finish(error || 'engine')
    if (event === 'done') return finish(text.value.trim() ? null : 'empty')
    if (event !== 'progress') return

    elapsed = processedMs
    const known = durationMs > 0 && durationMs >= processedMs
    clock.textContent = time(processedMs) + (known ? ' / ' + time(durationMs) : '')
    if (known) {
      progress.max = durationMs
      progress.value = processedMs
    } else progress.removeAttribute('value')
    if (segment) {
      segments++
      const follow = text.scrollTop + text.clientHeight >= text.scrollHeight - 1
      text.setRangeText((text.value ? '\n' : '') + '[' + time(segment.startMs) + '] ' + segment.text,
        text.value.length, text.value.length, 'preserve')
      if (follow) text.scrollTop = text.scrollHeight
    }
  }

  // A tiny file may finish before the picker reply reaches the renderer.
  const pending = []
  api.onImport(event => {
    if (phase === 'picking') pending.push(event)
    else update(event)
  })
  open.addEventListener('click', async () => {
    if (busy || phase !== 'idle' || document.querySelector('dialog[open]')) return
    phase = 'picking'
    open.disabled = true
    api.importOpen(true)
    const result = await api.importFile().catch(() => ({ error: 'engine' }))
    const events = pending.splice(0)
    if (result.cancelled) return close()
    phase = 'running'
    elapsed = segments = 0
    filename.textContent = filename.title = result.name || ''
    title.textContent = label('Transcribing…', 'Transcribiendo…')
    clock.textContent = ''
    status.classList.remove('error')
    status.textContent = label('Processed on this PC. Nothing is added to history.', 'Se procesa en tu equipo, sin guardar en el historial.')
    text.readOnly = discard.hidden = append.hidden = true
    cancel.hidden = cancel.disabled = progress.hidden = text.hidden = false
    progress.removeAttribute('value')
    dialog.showModal()
    if (result.error) return finish(result.error)
    for (const event of events) update(event)
  })

  function cancelImport() {
    if (phase !== 'running') return
    phase = 'cancelling'
    cancel.disabled = true
    status.textContent = label('Cancelling…', 'Cancelando…')
    api.cancelImport()
  }

  cancel.addEventListener('click', cancelImport)
  discard.addEventListener('click', close)
  dialog.addEventListener('cancel', event => {
    event.preventDefault()
    if (phase === 'review' || phase === 'error') close()
    else cancelImport()
  })
  text.addEventListener('input', () => { append.disabled = !text.value.trim() })
  append.addEventListener('click', () => {
    if (phase !== 'review' || !text.value.trim()) return
    const separator = transcript.value && !transcript.value.endsWith('\n') ? '\n' : ''
    transcript.value += separator + text.value
    close()
    transcript.dispatchEvent(new Event('input'))
    transcript.focus()
    transcript.scrollTop = transcript.scrollHeight
  })

  return {
    get open() { return phase !== 'idle' },
    setBusy(value) {
      busy = value
      open.disabled = busy || phase !== 'idle'
    },
    deferUpdate() {
      status.textContent = label('Finish the import, then quit again.', 'Termina la importación y vuelve a salir.')
    }
  }
}
