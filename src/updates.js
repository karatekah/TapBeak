const { createHash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { Readable } = require('node:stream')
const { pipeline } = require('node:stream/promises')
const { verifyPackage } = require('./update-signature')

const repo = 'karatekah/TapBeak'
const latest = 'https://api.github.com/repos/' + repo + '/releases/latest'
const releases = 'https://github.com/' + repo + '/releases/latest'

function newer(release, version) {
  if (release.draft !== false || release.prerelease !== false ||
      typeof release.tag_name !== 'string' || !/^v(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/.test(release.tag_name)) return
  const next = release.tag_name.slice(1)
  const installed = version.split('.').map(Number)
  for (const [i, part] of next.split('.').map(Number).entries()) {
    if (part !== installed[i]) return part > installed[i] ? next : undefined
  }
}

async function read(response, limit) {
  const chunks = []
  let bytes = 0
  for await (const chunk of response.body) {
    bytes += chunk.length
    if (bytes > limit) throw new Error('Oversized response')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

function createUpdater({ version, directory, publicKey, launch, request = fetch, notify = () => {} }) {
  let state = { phase: 'off' }
  let enabled = false
  let pending
  let ready
  function status() {
    return { ...state, version, enabled }
  }
  function show(phase, details) {
    state = { phase, ...details }
    notify(status())
  }

  async function get(url, signal) {
    signal.throwIfAborted()
    const options = { signal, redirect: 'manual', headers: { 'User-Agent': 'TapBeak' } }
    let response = await request(url, options)
    if (url !== latest && [301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel()
      const target = new URL(response.headers.get('location'))
      if (!['https://release-assets.githubusercontent.com', 'https://objects.githubusercontent.com'].includes(target.origin) ||
          target.username || target.password) throw new Error('Unexpected asset redirect')
      response = await request(target.href, { ...options, redirect: 'error' })
    }
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel()
      throw new Error('Update service unavailable')
    }
    return response
  }

  async function lookup(cancel) {
    // No file left behind by another run is trusted, even if its name matches.
    if (fs.existsSync(directory)) {
      for (const file of fs.readdirSync(directory)) {
        if (/^TapBeak-\d+\.\d+\.\d+-win-x64\.exe(\.part)?$/.test(file)) {
          try { fs.unlinkSync(path.join(directory, file)) } catch { /* Installer still in use. */ }
        }
      }
    }
    const signal = AbortSignal.any([cancel, AbortSignal.timeout(30000)])
    const release = JSON.parse(await read(await get(latest, signal), 1024 * 1024))
    signal.throwIfAborted()
    const next = newer(release, version)
    if (!next) return show('current')
    const name = 'TapBeak-' + next + '-win-x64.exe'
    const assets = release.assets || []
    const size = assets.find(asset => asset.name === name)?.size
    if (!Number.isSafeInteger(size) || size <= 0 || size > 1024 ** 3 ||
        !['.sha256', '.sha256.sig'].every(ext => assets.some(asset => asset.name === name + ext))) {
      return show('unverified')
    }
    const url = 'https://github.com/' + repo + '/releases/download/v' + next + '/' + name
    const sum = await read(await get(url + '.sha256', signal), 256)
    const signature = await read(await get(url + '.sha256.sig', signal), 64)
    signal.throwIfAborted()
    let digest
    try {
      digest = verifyPackage(name, sum, signature, publicKey)
    } catch {
      return show('unverified')
    }
    await downloadInstaller({ name, next, digest, url, size }, cancel)
  }

  async function downloadInstaller({ name, next, digest, url, size }, cancel) {
    const file = path.join(directory, name)
    const partial = file + '.part'
    const hash = createHash('sha256')
    let received = 0
    show('downloading', { next, percent: 0 })
    fs.mkdirSync(directory, { recursive: true })
    const download = AbortSignal.any([cancel, AbortSignal.timeout(30 * 60 * 1000)])
    const response = await get(url, download)
    try {
      await pipeline(Readable.fromWeb(response.body), async function* (chunks) {
        for await (const chunk of chunks) {
          received += chunk.length
          if (received > size) throw new Error('Oversized package')
          hash.update(chunk)
          const percent = Math.floor(received * 99 / size)
          if (!download.aborted && percent > state.percent) show('downloading', { next, percent })
          yield chunk
        }
      }, fs.createWriteStream(partial, { flags: 'wx' }), { signal: download })
      download.throwIfAborted()
      if (received !== size || hash.digest('hex') !== digest) return show('unverified')
      fs.renameSync(partial, file)
      ready = { file, digest }
      show('ready', { next })
    } finally {
      if (!ready) fs.rmSync(partial, { force: true })
    }
  }

  function check() {
    if (!enabled || ready) return
    if (pending) return pending.done
    const controller = new AbortController()
    show('checking')
    const done = lookup(controller.signal).catch(error => {
      if (!controller.signal.aborted) show(error.code === 'ENOSPC' ? 'storage' : 'failed')
    }).finally(() => { pending = undefined })
    pending = { controller, done }
    return done
  }

  function cancel() {
    pending?.controller.abort()
    return pending?.done
  }

  async function enable(value) {
    enabled = value === true
    if (!enabled) {
      const done = cancel()
      const file = ready?.file
      ready = undefined
      show('off')
      if (file) await fs.promises.rm(file, { force: true }).catch(() => {})
      return done
    }
    if (pending?.controller.signal.aborted) await pending.done
    return check()
  }

  function installOnQuit(busy) {
    if (busy || !ready || state.phase !== 'ready') return
    const { file, digest } = ready
    ready = undefined
    launch(file, digest)
  }

  return { status, enable, check, cancel, installOnQuit }
}

module.exports = { createUpdater, releases }
