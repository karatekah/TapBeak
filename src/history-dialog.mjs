export function createHistoryDialog(label, transcript) {
  const api = window.dictation
  const open = document.querySelector('#openHistory')
  const dialog = document.querySelector('#historyDialog')
  const close = document.querySelector('#closeHistory')
  const toggle = document.querySelector('#historyEnabled')
  const help = document.querySelector('#historyHelp')
  const privacy = document.querySelector('#privacy')
  const error = document.querySelector('#historyError')
  const filter = document.querySelector('#historyFilter')
  const search = document.querySelector('#historySearch')
  const row = document.querySelector('#historyRow')
  const list = document.querySelector('#historyList')
  const count = document.querySelector('#historyCount')
  const clear = document.querySelector('#clearHistory')
  const confirmation = document.querySelector('#confirmHistory')
  const confirm = document.querySelector('#confirmDelete')
  const cancel = document.querySelector('#cancelDelete')
  let selected
  let unreadable = false
  let entries = []
  let enabled = false
  let failed = false
  let limit
  let busy = false

  open.title = label('History', 'Historial')
  open.setAttribute('aria-label', open.title)
  open.querySelector('span').textContent = open.title
  close.title = label('Close', 'Cerrar')
  close.setAttribute('aria-label', close.title)
  document.querySelector('#historyTitle').textContent = label('Local history', 'Historial local')
  document.querySelector('#historyLabel').textContent = label('Save new dictations', 'Guardar dictados nuevos')
  search.placeholder = label('Search dictations', 'Buscar dictados')
  search.setAttribute('aria-label', search.placeholder)
  clear.textContent = label('Clear all', 'Borrar todo')
  cancel.textContent = label('Cancel', 'Cancelar')

  function showPrivacy() {
    privacy.classList.toggle('error', failed)
    privacy.textContent = failed ? label('History save failed', 'No se guardó en el historial')
      : enabled ? label('Local history on', 'Historial activo')
        : label('Processed locally', 'Procesado en tu equipo')
  }

  function append(text) {
    dialog.close()
    const separator = transcript.value && !transcript.value.endsWith('\n') ? '\n' : ''
    transcript.value += separator + text
    transcript.dispatchEvent(new Event('input'))
    transcript.focus()
    transcript.scrollTop = transcript.scrollHeight
  }

  function fold(text) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  }

  function render() {
    clear.hidden = !entries.length && !unreadable
    if (unreadable) {
      error.textContent = label('Unable to read the saved dictations.', 'No se pudieron leer los dictados.')
      return
    }
    filter.hidden = !entries.length
    const query = fold(search.value.trim())
    const matches = query ? entries.filter(entry => fold(entry.text).includes(query)) : entries
    list.replaceChildren()
    for (const entry of matches) {
      const item = row.content.firstElementChild.cloneNode(true)
      const phrase = item.querySelector('p')
      phrase.id = 'entry-' + entry.id
      phrase.textContent = entry.text
      const add = item.querySelector('.appendEntry')
      add.textContent = label('Append', 'Añadir')
      add.title = label('Append to the draft in TapBeak', 'Añadir al final del borrador en TapBeak')
      add.setAttribute('aria-describedby', phrase.id)
      add.addEventListener('click', () => append(entry.text))
      const remove = item.querySelector('.deleteEntry')
      remove.title = label('Delete dictation', 'Borrar dictado')
      remove.setAttribute('aria-label', remove.title)
      remove.setAttribute('aria-describedby', phrase.id)
      remove.addEventListener('click', () => ask(entry.id))
      list.append(item)
    }
    count.textContent = query ? (matches.length
      ? label('Matches', 'Coincidencias') + ' · ' + matches.length
      : label('No matching dictations.', 'No hay coincidencias.'))
      : entries.length ? label('Saved', 'Guardados') + ' · ' + entries.length + ' / ' + limit
      : enabled ? label('Your next dictation will appear here.', 'Tu próximo dictado aparecerá aquí.')
        : label('History is off.', 'El historial está desactivado.')
  }
  search.addEventListener('input', () => {
    render()
    list.scrollTop = 0
  })

  function ask(id) {
    selected = id
    document.querySelector('#deleteTitle').textContent = id
      ? label('Delete this dictation?', '¿Borrar este dictado?')
      : label('Clear all history?', '¿Borrar todo el historial?')
    document.querySelector('#deleteHelp').textContent = id
      ? label('This removes the entry from history. Your draft stays as it is.',
        'Se borrará la entrada del historial. El borrador se conservará.')
      : label('All saved dictations will be deleted, including hidden results. This cannot be undone.',
        'Se eliminarán todos los dictados guardados, incluso los que no ves en la búsqueda. No se puede deshacer.')
    confirm.textContent = id ? label('Delete', 'Borrar') : clear.textContent
    confirmation.showModal()
  }
  clear.addEventListener('click', () => ask())
  cancel.addEventListener('click', () => confirmation.close())
  confirmation.addEventListener('cancel', event => {
    if (confirm.disabled) event.preventDefault()
  })
  confirm.addEventListener('click', async () => {
    cancel.disabled = confirm.disabled = true
    error.textContent = ''
    try {
      if (selected) {
        await api.removeHistoryEntry(selected)
        entries = entries.filter(entry => entry.id !== selected)
        if (!entries.length) search.value = ''
      } else {
        await api.clearHistory()
        reset()
      }
      render()
    } catch {
      error.textContent = label('Could not delete. Try again.', 'No se pudo borrar. Inténtalo de nuevo.')
    } finally {
      cancel.disabled = confirm.disabled = false
      confirmation.close()
      if (entries.length) search.focus()
      else toggle.focus()
    }
  })

  function lock(value) {
    list.inert = search.disabled = clear.disabled = close.disabled = value
    toggle.disabled = value || (unreadable && !enabled)
    if (value) error.textContent = ''
  }
  dialog.addEventListener('cancel', event => {
    if (close.disabled) event.preventDefault()
  })
  open.addEventListener('click', async () => {
    reset()
    lock(true)
    toggle.checked = enabled
    dialog.showModal()
    try {
      entries = await api.listHistory()
    } catch {
      unreadable = true
    } finally {
      render()
      lock(false)
      if (unreadable) close.focus()
      else if (entries.length) search.focus()
      else toggle.focus()
    }
  })
  close.addEventListener('click', () => dialog.close())
  function reset() {
    entries = []
    unreadable = false
    clear.hidden = true
    toggle.disabled = false
    search.value = ''
    filter.hidden = true
    list.replaceChildren()
    count.textContent = ''
  }
  dialog.addEventListener('close', () => {
    if (!dialog.open) reset()
  })
  toggle.addEventListener('change', async () => {
    lock(true)
    try {
      enabled = await api.setHistoryEnabled(toggle.checked)
      failed = false
      showPrivacy()
      render()
    } catch {
      toggle.checked = enabled
      error.textContent = label('Could not change history settings.', 'No se pudo cambiar el ajuste del historial.')
    } finally {
      lock(false)
      toggle.focus()
    }
  })

  return {
    get open() { return dialog.open },
    configure(values) {
      enabled = values.historyEnabled
      limit = values.historyLimit ?? limit
      help.textContent = label(
        'Keep the last ' + limit + ' final texts encrypted on this PC. No audio. Turning this off keeps saved entries.',
        'Hasta ' + limit + ' dictados como texto cifrado en este equipo, sin audio. Desactivar esta opción no borra el historial.')
      open.disabled = busy
      showPrivacy()
    },
    update(phase, text, historyError) {
      busy = phase !== 'idle'
      open.disabled = busy || !limit
      if (text) {
        failed = Boolean(historyError)
        showPrivacy()
      }
    }
  }
}
