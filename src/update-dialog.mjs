export function createUpdateDialog(label) {
  const api = window.dictation
  const open = document.querySelector('#openUpdates')
  const dialog = document.querySelector('#updatesDialog')
  const close = document.querySelector('#closeUpdates')
  const toggle = document.querySelector('#autoUpdates')
  const manual = document.querySelector('#manualUpdate')
  const check = document.querySelector('#checkUpdates')
  const status = document.querySelector('#updateStatus')
  const progress = document.querySelector('#updateProgress')
  const title = label('Updates', 'Actualizaciones')
  open.querySelector('span').textContent = title
  document.querySelector('#updatesTitle').textContent = title
  close.setAttribute('aria-label', label('Close updates', 'Cerrar actualizaciones'))
  document.querySelector('#updatesLabel').textContent = label('Automatic updates', 'Actualizaciones automáticas')
  document.querySelector('#updatesHelp').textContent = label(
    'Check GitHub at startup and every 24 hours. Download signed stable releases and install on quit.',
    'Busca en GitHub al abrir y cada 24 horas. Descarga versiones estables firmadas y las instala al salir.')
  manual.querySelector('span').textContent = label('Manual download', 'Descarga manual')
  manual.title = label('Open GitHub Releases in your browser', 'Abrir GitHub Releases en el navegador')
  check.textContent = label('Check now', 'Buscar ahora')
  const messages = {
    off: label('Off. This switch saves your choice immediately.',
      'Desactivadas. El cambio se guarda al instante.'),
    checking: label('Checking for updates…', 'Buscando actualizaciones…'),
    current: label('You have the latest version available.', 'Ya tienes la versión más reciente disponible.'),
    unverified: label('Could not verify the update. Nothing will be installed.',
      'No se pudo verificar la actualización. No se instalará.'),
    storage: label('Free up disk space and try again.', 'Libera espacio en el disco y vuelve a intentar.'),
    failed: label('Check your connection and try again. Dictation still works offline.',
      'Revisa la conexión e inténtalo de nuevo. Puedes seguir dictando sin conexión.'),
    manual: label('Automatic updates require an installed copy of TapBeak.',
      'Instala TapBeak en Windows para activar las actualizaciones automáticas.')
  }

  let ready = false
  function render({ phase, installed, version, enabled, next, percent }) {
    ready = phase === 'ready'
    document.querySelector('#updateVersion').textContent = 'v' + version
    open.classList.toggle('ready', ready)
    toggle.checked = enabled
    toggle.disabled = !installed
    manual.disabled = false
    check.hidden = !enabled || phase === 'ready'
    check.disabled = phase === 'checking' || phase === 'downloading'
    progress.hidden = phase !== 'downloading'
    if (!progress.hidden) progress.value = percent
    status.classList.toggle('error', ['unverified', 'storage', 'failed'].includes(phase))
    if (phase === 'downloading') {
      status.textContent = label('Downloading ', 'Descargando ') + 'v' + next + ' · ' + percent + '%'
    } else if (phase === 'ready') {
      status.textContent = 'v' + next + label(' verified. It will install when you quit TapBeak.',
        ' verificada. Se instalará cuando salgas de TapBeak.')
    } else status.textContent = messages[installed ? phase : 'manual']
  }

  open.addEventListener('click', () => {
    dialog.showModal()
    api.getUpdates().then(render)
  })
  close.addEventListener('click', () => dialog.close())
  toggle.addEventListener('change', async () => {
    toggle.disabled = true
    try {
      render(await api.setAutoUpdates(toggle.checked))
    } catch {
      render(await api.getUpdates())
      status.textContent = label('Could not save this change.', 'No se pudo guardar el cambio.')
    }
  })
  manual.addEventListener('click', async () => {
    try {
      await api.manualUpdate()
    } catch {
      status.textContent = label('Open ', 'Abre ') + 'github.com/karatekah/TapBeak/releases/latest'
    }
  })
  check.addEventListener('click', () => api.checkUpdates().then(render))
  api.onUpdates(render)
  api.getUpdates().then(render)
  return { get ready() { return ready } }
}
