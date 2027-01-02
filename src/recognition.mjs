export function createRecognition(label) {
  const list = document.querySelector('#models')
  const template = document.querySelector('#modelRow')
  const status = document.querySelector('#modelStatus')
  const search = document.querySelector('#modelSearch')
  const filter = document.querySelector('#modelFilter')
  const language = document.querySelector('#language')
  const gpu = document.querySelector('#useGpu')
  const last = document.querySelector('#lastRecognition')
  const locale = document.documentElement.lang
  const seconds = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const names = new Intl.DisplayNames([locale], { type: 'language' })
  const capitalize = name => name[0].toLocaleUpperCase(locale) + name.slice(1)
  // Chromium's reduced locale data can return the raw codes for Bashkir and Tibetan.
  const labels = {
    auto: label('Auto-detect', 'Automático'),
    ba: label('Bashkir', 'Baskir'),
    bo: label('Tibetan', 'Tibetano')
  }
  const languageName = code => labels[code] || capitalize(names.of(code))
  const descriptions = {
    tiny: label('Faster', 'Más rápido'),
    base: label('Balanced', 'Equilibrado'),
    small: label('Higher accuracy', 'Mayor precisión'),
    'large-v3-turbo-q5_0': label('Fast, detailed dictation', 'Dictado rápido y preciso'),
    'large-v3-q5_0': label('Accuracy first', 'Prioriza la precisión'),
    'parakeet-ultra': label('Precise dictation', 'Dictado preciso'),
    'parakeet-v3': label('Fast dictation', 'Dictado rápido'),
    'cohere-nano': label('Lightweight dictation', 'Dictado ligero'),
    'cohere-2': label('Detailed transcription', 'Transcripción detallada')
  }
  const size = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const modelSize = bytes => bytes >= 2 ** 30
    ? size.format(bytes / 2 ** 30) + ' GiB' : Math.round(bytes / 2 ** 20) + ' MiB'
  const messages = {
    installed: label('Downloaded and verified. Select it and save to use it.',
      'Descarga verificada. Selecciona el modelo y guarda para usarlo.'),
    cancelled: label('Download cancelled.', 'Descarga cancelada.'),
    storage: label('Not enough disk space.', 'Espacio en disco insuficiente.'),
    failed: label('Download failed. Check your connection and retry.',
      'Falló la descarga. Revisa la conexión y vuelve a intentarlo.'),
    removed: label('Model removed.', 'Modelo eliminado.'),
    removeFailed: label('Could not remove the model.', 'No se pudo eliminar el modelo.')
  }
  let pending
  let active
  let selected
  let currentName
  let models = []
  document.querySelector('#modelsTitle').textContent = label('Speech models', 'Modelos de voz')
  const searchLabel = label('Search models', 'Buscar modelos')
  search.placeholder = searchLabel
  search.setAttribute('aria-label', search.placeholder)
  filter.setAttribute('aria-label', label('Filter models', 'Filtrar modelos'))
  filter.add(new Option(label('Compatible', 'Compatibles'), 'language'))
  filter.add(new Option(label('Installed', 'Instalados'), 'installed'))
  filter.add(new Option(label('Meetings', 'Reuniones'), 'meetings'))
  filter.add(new Option(label('All models', 'Todos'), 'all'))
  document.querySelector('#languageLabel').textContent = label('Dictation language', 'Idioma del dictado')
  document.querySelector('#gpuTitle').textContent = label('GPU acceleration', 'Aceleración por GPU')
  const gpuHelp = document.querySelector('#gpuHelp')
  gpu.title = gpuHelp.textContent = label(
    'Try Vulkan and switch to CPU if needed.', 'Usa Vulkan y recurre a la CPU si falla.')
  gpu.addEventListener('change', () => {
    last.hidden = true
    gpuHelp.hidden = false
  })

  function setLanguages(codes) {
    const first = ['auto', 'es', 'en']
    const others = codes.filter(code => !first.includes(code))
      .map(code => new Option(languageName(code), code))
      .sort((a, b) => a.text.localeCompare(b.text, locale))
    language.replaceChildren(...first.map(code => new Option(languageName(code), code)), ...others)
  }

  list.addEventListener('change', event => {
    selected = event.target.value
    status.textContent = ''
    render()
  })

  function filterModels() {
    list.scrollTop = 0
    status.textContent = ''
    render()
  }
  search.addEventListener('input', filterModels)
  search.addEventListener('keydown', event => {
    // The search field clears itself on Escape before the next Escape closes settings.
    if (event.key === 'Escape' && search.value) event.stopPropagation()
  })
  filter.addEventListener('change', filterModels)
  language.addEventListener('change', filterModels)

  function incompatible() {
    const choice = models.find(item => item.id === selected)
    return choice && !choice.languages.includes(language.value)
  }

  const searchable = value => value.toLowerCase().replace(/[-_\s]+/g, ' ').trim()
  function render() {
    const query = searchable(search.value)
    let visible = 0
    for (const [index, model] of models.entries()) {
      const { id, name, bytes, installed, meetings, recommended, languages } = model
      let row = list.querySelector('[data-model="' + id + '"]')
      if (!row) {
        row = template.content.firstElementChild.cloneNode(true)
        row.dataset.model = id
        row.querySelector('strong').textContent = name
        row.querySelector('progress').setAttribute('aria-label', name)
        row.querySelector('button').addEventListener('click', () => manage(id, name))
        row.querySelector('.recommended span').textContent = label('Recommended', 'Recomendado')
        const meeting = row.querySelector('.meetings')
        meeting.title = label('Supports meetings', 'Compatible con reuniones')
        meeting.setAttribute('aria-label', meeting.title)
      }
      if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null)
      const compatible = languages.includes(language.value)
      const matches = { language: compatible, installed, meetings, all: true }[filter.value]
      const downloading = pending?.id === id
      row.hidden = !downloading && (!matches || !searchable(name).includes(query))
      if (!row.hidden) visible++
      row.querySelector('.recommended').hidden = !recommended
      row.querySelector('.meetings').hidden = !meetings
      const radio = row.querySelector('input')
      radio.value = id
      radio.disabled = !installed || !compatible
      radio.checked = installed && id === selected
      const protectedModel = installed && (id === active || id === selected)
      const badge = row.querySelector('.inUse')
      badge.textContent = id === active ? label('In use', 'En uso') : id === selected
        ? label('Selected', 'Seleccionado') : label('Installed', 'Instalado')
      badge.hidden = !installed
      const action = row.querySelector('button')
      action.hidden = protectedModel
      action.disabled = Boolean(pending && !downloading) || (!compatible && !installed && !downloading)
      const verb = downloading ? label('Stop', 'Detener')
        : installed ? label('Remove', 'Eliminar') : label('Download', 'Descargar')
      action.querySelector('span').textContent = verb
      action.title = verb + ' ' + name
      action.setAttribute('aria-label', recommended ? action.title + ' · ' + label('Recommended', 'Recomendado') : action.title)
      action.classList.toggle('remove', installed)
      action.classList.toggle('stop', downloading)
      const progress = row.querySelector('progress')
      progress.hidden = !downloading
      const detail = row.querySelector('small')
      if (downloading) {
        pending.progress = progress
        pending.detail = detail
        updateProgress(id, pending.percent)
      } else {
        const hint = compatible ? descriptions[id] : label('Language unavailable', 'Idioma no compatible')
        detail.textContent = [hint, modelSize(bytes)].join(' · ')
      }
    }
    if (models.length && !visible) {
      status.textContent = label('No matches. Try a different filter or search.',
        'Sin resultados. Prueba con otro filtro o búsqueda.')
    } else if (incompatible()) {
      status.textContent = label('Select a model for this language.', 'Elige un modelo para este idioma.')
    }
  }

  function updateProgress(id, percent) {
    if (id !== pending?.id) return
    pending.percent = percent
    pending.progress.value = percent
    pending.detail.textContent = percent + ' %'
  }
  window.dictation.onProgress(updateProgress)

  async function refresh() {
    try {
      if (!models.length) status.textContent = label('Checking models…', 'Comprobando modelos…')
      const catalog = await window.dictation.listModels()
      models = catalog.toSorted((a, b) => Number(b.id === active) - Number(a.id === active) ||
        Number(b.installed) - Number(a.installed) || Number(b.recommended) - Number(a.recommended))
      search.placeholder = searchLabel + ' (' + models.length + ')'
      status.textContent = ''
      render()
    } catch {
      status.textContent = label('Could not check models.', 'No se pudieron comprobar los modelos.')
    }
  }

  async function manage(id, name) {
    if (pending) {
      if (pending.id === id) window.dictation.cancelDownload(id)
      return
    }
    const model = models.find(item => item.id === id)
    let result
    status.textContent = ''
    try {
      if (model.installed) {
        if (!window.confirm(label('Remove ' + name + ' from this PC?', '¿Eliminar ' + name + ' de este equipo?'))) return
        await window.dictation.removeModel(id)
        result = 'removed'
      } else {
        pending = { id, percent: 0 }
        render()
        result = await window.dictation.installModel(id)
      }
    } catch {
      result = model.installed ? 'removeFailed' : 'failed'
    }
    pending = undefined
    const row = list.querySelector('[data-model="' + id + '"]')
    const focused = row.contains(document.activeElement)
    await refresh()
    status.textContent = messages[result]
    if (result === 'installed' && focused) row.querySelector('input').focus()
  }

  return {
    refresh,
    setLanguages,
    incompatible,
    showResult({ backend, gpuFallback, elapsedMs }) {
      const processor = gpuFallback ? label('CPU fallback', 'CPU de respaldo') : backend.toUpperCase()
      last.textContent = [label('Last dictation', 'Último dictado'), processor, seconds.format(elapsedMs / 1000) + ' s'].join(' · ')
    },
    summary(values) {
      currentName = models.find(item => item.id === values.model)?.name ?? values.modelName ?? currentName
      return (currentName ?? capitalize(values.model)) + ' · ' + languageName(values.language)
    },
    reset(values) {
      active = selected = values.model
      language.value = values.language
      gpu.checked = values.useGpu
      last.hidden = !last.textContent
      gpuHelp.hidden = !last.hidden
      search.value = ''
      filter.value = 'language'
      filterModels()
    },
    get useGpu() { return gpu.checked },
    get language() { return language.value },
    get model() { return selected }
  }
}
