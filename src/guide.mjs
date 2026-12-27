// Read the recorder's existing stream. Never open another audio device or play it back.
function monitor(stream, meter) {
  const context = new AudioContext()
  const analyser = context.createAnalyser()
  context.createMediaStreamSource(stream).connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples)
    let peak = 0
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
    meter.value = Math.max(meter.value * 0.76, Math.min(1, Math.sqrt(peak * 2)))
  }, 60)
  return () => {
    clearInterval(timer)
    meter.value = 0
    context.close().catch(() => {})
  }
}

export function createGuide(label, back) {
  const welcome = document.querySelector('#welcome')
  const practice = document.querySelector('#practice')
  const tools = document.querySelector('#practiceTools')
  const level = document.querySelector('#micLevel')
  const panel = document.querySelector('#settings')
  const general = document.querySelector('#general')
  const editor = document.querySelector('#editor')
  const open = document.querySelector('#openSettings')
  const record = document.querySelector('#record')
  const skip = document.querySelector('#skipPractice')
  const previous = document.querySelector('#backGuide')
  const languageField = document.querySelector('.languageField')
  const recognition = languageField.parentElement
  const cancel = document.querySelector('#cancelSettings')
  const save = document.querySelector('#saveSettings')
  const help = document.querySelector('#practiceHelp')
  const levelLabel = document.querySelector('#levelLabel')
  const levelTitle = label('Microphone level', 'Nivel del micrófono')
  const skipTitle = label('Skip', 'Omitir')
  let stopMonitor

  document.querySelector('#welcomeTitle').textContent = label('Your first dictation', 'Tu primer dictado')
  document.querySelector('#welcomeHelp').textContent = label(
    'Choose your language, microphone and shortcut. You can change them later in Settings.',
    'Elige el idioma, el micrófono y el atajo. Puedes cambiarlos después en Ajustes.')
  document.querySelector('#practiceTitle').textContent = label('Try saying a sentence', 'Prueba con una frase')
  previous.textContent = label('Back', 'Atrás')
  skip.textContent = label('Skip test', 'Omitir prueba')
  previous.addEventListener('click', back)
  skip.addEventListener('click', () => finish(false))

  function setup() {
    practice.hidden = tools.hidden = true
    welcome.hidden = false
    // Reuse the full language list, input device selection and shortcut controls.
    general.prepend(languageField)
    panel.setAttribute('aria-labelledby', 'welcomeTitle')
    general.setAttribute('role', 'group')
    general.setAttribute('aria-labelledby', 'welcomeTitle')
    cancel.textContent = skipTitle
    save.textContent = label('Continue', 'Continuar')
    document.querySelector('#language').focus()
  }

  function tryRecording(values) {
    panel.hidden = welcome.hidden = true
    practice.hidden = tools.hidden = editor.hidden = false
    help.textContent = values.registered
      ? label('Press Record or use the shortcut below. Speak, then press again to stop.',
        'Pulsa Grabar o usa el atajo de abajo. Habla y vuelve a pulsar para terminar.')
      : label('Press Record, speak and press Stop to see your text.',
        'Pulsa Grabar, habla y pulsa Detener para ver el texto.')
    levelLabel.textContent = levelTitle
    document.querySelector('#practicePrivacy').textContent = values.registered && values.autoInsert
      ? label('This test stays in TapBeak. After setup the shortcut types in the active field.',
        'Esta prueba se queda en TapBeak. Después, el atajo escribirá en el campo activo.')
      : label('This test stays in TapBeak. Your audio is not saved.',
        'Esta prueba se queda en TapBeak. El audio no se guarda.')
    record.setAttribute('aria-describedby', 'practiceHelp status')
    record.focus()
  }

  function finish(success) {
    window.dictation.finishGuide()
    welcome.hidden = practice.hidden = tools.hidden = panel.hidden = true
    recognition.prepend(languageField)
    panel.setAttribute('aria-labelledby', 'settingsTitle')
    general.setAttribute('role', 'tabpanel')
    general.setAttribute('aria-labelledby', 'generalTab')
    cancel.textContent = label('Cancel', 'Cancelar')
    save.textContent = label('Save', 'Guardar')
    editor.hidden = open.hidden = false
    record.setAttribute('aria-describedby', 'status')
    if (success) {
      document.querySelector('#status').textContent = label('First dictation ready', 'Primer dictado listo')
      document.querySelector('#transcript').focus()
    } else record.focus()
  }

  function update(phase, stream, text) {
    if (practice.hidden) return
    stopMonitor?.()
    stopMonitor = undefined
    previous.disabled = skip.disabled = phase !== 'idle'
    if (phase === 'recording') {
      try {
        stopMonitor = monitor(stream, level)
      } catch {
        levelLabel.textContent = label('Level unavailable', 'Nivel no disponible')
      }
    }
    if (text) finish(true)
  }

  return { setup, tryRecording, finish, update, get configuring() { return !welcome.hidden } }
}
