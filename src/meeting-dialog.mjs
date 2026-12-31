import { startMeetingMic } from './meeting-mic.mjs'

function clock(ms) {
  const seconds = Math.floor(ms / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':')
}

export function createMeetingDialog(label, transcript, messages) {
  const api = window.dictation
  const element = id => document.getElementById(id)
  const open = element('openMeeting')
  const dialog = element('meetingDialog')
  const title = element('meetingTitle')
  const count = element('speakerCount')
  const status = element('meetingStatus')
  const time = element('meetingTime')
  const file = element('meetingFile')
  const progress = element('meetingProgress')
  const names = element('speakerNames')
  const turns = element('meetingTurns')
  const cancel = element('cancelMeeting')
  const pick = element('importMeeting')
  const record = element('recordMeeting')
  const stop = element('stopMeeting')
  const discard = element('discardMeeting')
  const append = element('appendMeeting')
  const speaker = id => label('Speaker ', 'Hablante ') + id
  const errors = {
    busy: label('Finish dictating and try again.', 'Termina el dictado e inténtalo de nuevo.'),
    audio: label('This file has no audio track.', 'El archivo no tiene pista de audio.'),
    format: label('Windows could not read this file. Try a WAV, MP3 or MP4 file.',
      'Windows no pudo leer el archivo. Prueba con un WAV, MP3 o MP4.'),
    local: label('Copy the file to a local folder first.', 'Copia el archivo a una carpeta local.'),
    decoder: label('Check your Windows media features.', 'Revisa los componentes multimedia de Windows.'),
    speakers: label('Could not separate the voices. Try again or use Import for a plain transcript.',
      'No se pudieron separar las voces. Reintenta o usa Importar para transcribir sin separar hablantes.'),
    limit: label('Transcription fell behind. Try importing the recording or use a smaller model.',
      'La transcripción se retrasó. Prueba a importar la grabación o usa un modelo más pequeño.')
  }
  open.querySelector('span').textContent = label('Meeting', 'Reunión')
  element('speakerCountLabel').textContent = label('Max. speakers', 'Máx. de hablantes')
  count.add(new Option(label('Automatic', 'Automático'), '0'))
  for (let i = 1; i <= 6; i++) count.add(new Option(String(i), String(i)))
  element('meetingPrivacy').textContent = label(
    'Ask everyone before recording. Audio is processed on this PC and stays out of your history.',
    'Pide permiso antes de grabar. El audio se procesa en tu equipo y queda fuera del historial.')
  cancel.textContent = label('Cancel', 'Cancelar')
  pick.textContent = label('Import file', 'Importar archivo')
  record.textContent = label('Record', 'Grabar')
  stop.textContent = label('Stop', 'Detener')
  append.textContent = label('Append to draft', 'Añadir al borrador')

  let phase = 'idle'
  let job
  let timer
  function show(next, heading, notice) {
    phase = next
    title.textContent = heading
    status.textContent = notice
    status.classList.toggle('error', next === 'error')
    dialog.classList.toggle('live', next === 'live')
    element('meetingSetup').hidden = pick.hidden = record.hidden = next !== 'setup'
    names.hidden = turns.hidden = append.hidden = next !== 'review'
    discard.hidden = next !== 'review' && next !== 'error'
    discard.textContent = next === 'error' ? label('Close', 'Cerrar') : label('Discard', 'Descartar')
    cancel.hidden = !discard.hidden
    stop.hidden = next !== 'live'
    progress.hidden = next !== 'processing'
    file.hidden = !file.textContent || next === 'review'
  }

  function endCapture() {
    clearInterval(timer)
    job?.mic?.cancel()
    job = undefined
  }

  function close() {
    if (job) api.cancelImport()
    endCapture()
    phase = 'idle'
    dialog.close()
    api.importOpen(false)
    names.replaceChildren()
    turns.replaceChildren()
    file.textContent = time.textContent = ''
    progress.removeAttribute('value')
    open.focus()
  }

  function fail(code) {
    if (!job) return
    endCapture()
    if (code === 'microphone' || code === 'missingInput') api.cancelImport()
    show('error', label('Meeting interrupted', 'Reunión interrumpida'), errors[code] || messages[code] || messages.engine)
    discard.focus()
  }

  open.addEventListener('click', () => {
    if (phase !== 'idle' || document.querySelector('dialog[open]')) return
    api.importOpen(true)
    count.value = '0'
    show('setup', label('New meeting', 'Nueva reunión'), label(
      'Import a file or use your microphone. TapBeak estimates who spoke when. Review the names and turns afterwards.',
      'Importa un archivo o usa tu micrófono. TapBeak estima quién habló en cada turno. Después puedes corregir los nombres y el texto.'))
    dialog.showModal()
  })
  cancel.addEventListener('click', close)
  discard.addEventListener('click', close)
  dialog.addEventListener('cancel', event => {
    event.preventDefault()
    close()
  })

  const processing = () => show('processing', label('Transcribing…', 'Transcribiendo…'),
    label('Separating speakers on this PC.', 'Separando las voces en tu equipo.'))

  async function start(source) {
    if (phase !== 'setup') return
    const current = { source, segments: [], elapsed: 0 }
    job = current
    const live = source === 'mic'
    show('starting', label('Meeting', 'Reunión'), live ? messages.starting : label('Choose a file…', 'Elige un archivo…'))
    cancel.focus()
    try {
      const result = await api.meetingStart(source, Number(count.value))
      if (current !== job || phase !== 'starting') return
      if (result.error) return fail(result.error)
      if (result.cancelled) return close()
      if (!live) {
        file.textContent = result.name
        return processing()
      }
      const mic = await startMeetingMic(result.microphoneId, code => {
        if (current === job) fail(code)
      })
      if (current !== job) return mic.cancel()
      current.mic = mic
      show('live', label('Recording meeting', 'Grabando reunión'), label(
        'Stop to review the transcript. Cancel discards the recording.',
        'Detén la grabación para revisar el texto. Si cancelas, se descartará la grabación.'))
      const started = performance.now()
      time.textContent = clock(0)
      timer = setInterval(() => { time.textContent = clock(performance.now() - started) }, 250)
      stop.focus()
    } catch (error) {
      if (current === job) fail(error.code || (live ? 'microphone' : 'engine'))
    }
  }
  pick.addEventListener('click', () => start('file'))
  record.addEventListener('click', () => start('mic'))
  stop.addEventListener('click', async () => {
    if (phase !== 'live') return
    clearInterval(timer)
    const current = job
    processing()
    cancel.focus()
    try {
      await current.mic.stop()
      if (current !== job) return
      current.mic = undefined
      api.meetingStop()
    } catch {
      if (current === job) fail('microphone')
    }
  })

  // Keep speaker ids stable when a name changes or two people share a name.
  const nameOf = id => names.children[id - 1].querySelector('input').value.trim() || speaker(id)
  function addName() {
    const id = names.childElementCount + 1
    const field = document.createElement('label')
    const input = document.createElement('input')
    field.textContent = id
    input.setAttribute('aria-label', label('Name of ', 'Nombre de ') + speaker(id))
    input.placeholder = speaker(id)
    input.maxLength = 60
    input.autocomplete = 'off'
    input.dir = 'auto'
    input.addEventListener('input', () => {
      for (const select of turns.querySelectorAll('select')) select.options[id - 1].text = nameOf(id)
    })
    field.append(input)
    names.append(field)
    return input
  }

  function fillOptions(select, id) {
    select.replaceChildren()
    for (let i = 1; i <= names.childElementCount; i++) select.add(new Option(nameOf(i), i))
    if (names.childElementCount < 6) select.add(new Option(label('+ New speaker', '+ Nuevo hablante'), 'new'))
    select.value = id
  }

  function addTurn(segment) {
    const row = element('meetingTurn').content.firstElementChild.cloneNode(true)
    const stamp = clock(segment.startMs)
    row.querySelector('.turnTime').textContent = stamp
    const select = row.querySelector('select')
    select.setAttribute('aria-label', label('Speaker at ', 'Hablante en ') + stamp)
    fillOptions(select, segment.speaker)
    select.addEventListener('change', () => {
      if (select.value !== 'new') return
      const input = addName()
      for (const item of turns.querySelectorAll('select')) {
        fillOptions(item, item === select ? names.childElementCount : item.value)
      }
      input.focus()
    })
    const text = row.querySelector('textarea')
    text.setAttribute('aria-label', label('Text at ', 'Texto en ') + stamp)
    text.value = segment.text
    turns.append(row)
  }

  turns.addEventListener('input', () => {
    append.disabled = !Array.from(turns.querySelectorAll('textarea')).some(text => text.value.trim())
  })
  append.addEventListener('click', () => {
    if (phase !== 'review') return
    const lines = []
    for (const row of turns.children) {
      const text = row.querySelector('textarea').value.trim()
      if (!text) continue
      const stamp = row.querySelector('.turnTime').textContent
      lines.push('[' + stamp + '] ' + nameOf(row.querySelector('select').value) + ': ' + text)
    }
    if (!lines.length) return
    const separator = transcript.value && !transcript.value.endsWith('\n') ? '\n' : ''
    transcript.value += separator + lines.join('\n')
    close()
    transcript.dispatchEvent(new Event('input'))
    transcript.focus()
    transcript.scrollTop = transcript.scrollHeight
  })

  function review() {
    if (!job.segments.length) return fail('empty')
    time.textContent = clock(job.elapsed)
    show('review', label('Review meeting', 'Revisar reunión'),
      label('Edit names, speakers and text.', 'Corrige los nombres, los turnos y el texto.'))
    if (job.backlog) status.textContent = label('Recording stopped early. Review the available audio transcript.',
      'La grabación terminó antes de tiempo. Revisa el texto disponible.')
    for (const segment of job.segments) {
      while (names.childElementCount < segment.speaker) addName()
    }
    for (const segment of job.segments) addTurn(segment)
    job = undefined
    append.disabled = false
    names.querySelector('input').focus()
  }

  function capturing() {
    return job?.source === 'mic' && (phase === 'starting' || phase === 'live')
  }
  function deferUpdate() {
    status.textContent = capturing()
      ? label('Stop or cancel recording before quitting.', 'Detén o cancela la grabación antes de salir.')
      : label('Finish the meeting, then quit again.', 'Termina la reunión y vuelve a salir.')
  }
  api.onMeeting(event => {
    if (event.phase === 'deferred') return deferUpdate()
    if (!job) return
    if (event.phase === 'backlog' && phase === 'live') {
      job.backlog = true
      stop.click()
      status.textContent = label('Recording stopped to catch up. Finishing the captured audio…',
        'Se detuvo la grabación para procesar el audio pendiente…')
      return
    }
    if (event.phase === 'cancelled') {
      endCapture()
      return close()
    }
    if (event.phase === 'error') return fail(event.error)
    if (event.phase === 'done') return review()
    if (event.phase !== 'progress') return
    if (event.segment) {
      const { speaker } = event.segment
      if (!Number.isInteger(speaker) || speaker < 1 || speaker > 6) return fail('speakers')
      job.segments.push(event.segment)
    }
    job.elapsed = event.processedMs
    if (phase === 'live') return
    time.textContent = clock(job.elapsed)
    if (event.durationMs > 0 && event.durationMs >= job.elapsed) {
      time.textContent += ' / ' + clock(event.durationMs)
      progress.max = event.durationMs
      progress.value = job.elapsed
    } else progress.removeAttribute('value')
  })

  return {
    get open() { return dialog.open },
    get capturing() { return capturing() },
    setBusy(busy) { open.disabled = busy },
    deferUpdate
  }
}
