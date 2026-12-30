import fs from 'node:fs'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { generateKeyPairSync, hash, sign } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { launch, dictate } from './check-launch.mjs'

// Compile a tiny successor that can only change the disposable extraction. No registry,
// shortcuts, real release key, production test endpoint or privileged install needed.
function buildFixture(folder, metadata) {
  const archive = path.resolve('.local/release/nsis.7z')
  assert.equal(hash('sha256', fs.readFileSync(archive)),
    '44755ffcf6401ef358369fa80fb4351d7d0d649d8d3deda39a8d29035cbb9747')
  execFileSync('tar.exe', ['-xf', archive, '-C', folder])
  const file = path.join(folder, 'fixture.nsi')
  fs.writeFileSync(path.join(folder, 'package.json'), JSON.stringify(metadata))
  fs.copyFileSync('scripts/update.nsh', path.join(folder, 'update.nsh'))
  fs.writeFileSync(file, [
    'Unicode true',
    'RequestExecutionLevel user',
    'OutFile "fixture.exe"',
    '!define VERSION "' + metadata.version + '"',
    '!include "update.nsh"',
    'Section',
    '  StrCpy $INSTDIR "${FIXTURE_ROOT}\\Programs\\TapBeak"',
    '  !insertmacro WaitForTapBeak',
    '  SetOutPath "$INSTDIR\\resources\\app"',
    '  File "package.json"',
    'SectionEnd'
  ].join('\r\n'))
  execFileSync(path.join(folder, 'Bin/makensis.exe'), ['/V2', '/DFIXTURE_ROOT=' + folder, file], { stdio: 'inherit' })
  const payload = fs.readFileSync(path.join(folder, 'fixture.exe'))
  const name = 'TapBeak-' + metadata.version + '-win-x64.exe'
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const sum = Buffer.from(hash('sha256', payload) + '  ' + name + '\n')
  fs.writeFileSync(path.join(folder, 'fixture.sha256'), sum)
  fs.writeFileSync(path.join(folder, 'fixture.sig'), sign(null, sum, privateKey))
  return { name, pem: publicKey.export({ type: 'spki', format: 'pem' }) }
}

// Loaded only in the extracted test package. Replace the external network boundary.
function offlineFeed(folder, version, name) {
  const fs = require('node:fs')
  const path = require('node:path')
  process.env.LOCALAPPDATA = folder
  const read = ext => fs.readFileSync(path.join(folder, 'fixture.' + ext))
  const stage = () => read('stage').toString()
  const payload = read('exe')
  const base = 'https://github.com/karatekah/TapBeak/releases/download/v' + version + '/' + name
  global.fetch = async url => {
    if (stage() === 'offline') throw new Error('Offline')
    if (url === 'https://api.github.com/repos/karatekah/TapBeak/releases/latest') {
      return Response.json({
        tag_name: 'v' + version, draft: false, prerelease: false,
        assets: [{ name, size: payload.length }, { name: name + '.sha256' }, { name: name + '.sha256.sig' }]
      })
    }
    if (url === base + '.sha256') return new Response(read('sha256'))
    if (url === base + '.sha256.sig') return new Response(stage() === 'bad' ? Buffer.alloc(64) : read('sig'))
    if (url !== base) throw new Error('Unexpected request')
    let timer
    return new Response(new ReadableStream({
      start(stream) {
        stream.enqueue(payload.subarray(0, 8192))
        timer = setInterval(() => {
          if (stage() !== 'finish') return
          clearInterval(timer)
          stream.enqueue(payload.subarray(8192))
          stream.close()
        }, 100)
      },
      cancel() { clearInterval(timer) }
    }))
  }
}

export async function checkUpdate(root, folder) {
  assert.equal(path.dirname(folder), path.resolve('.local'))
  assert.match(path.basename(folder), /^installer-test-[A-Za-z0-9]{6}$/)
  assert.equal(root, path.join(folder, 'Programs', 'TapBeak'))
  const app = path.join(root, 'resources/app')
  const metadata = () => JSON.parse(fs.readFileSync(path.join(app, 'package.json')))
  const current = metadata()
  const [major, minor, patch] = current.version.split('.').map(Number)
  const next = [major, minor, patch + 1].join('.')
  const { name, pem } = buildFixture(folder, { ...current, version: next })
  const damaged = path.join(folder, 'damaged.exe')
  fs.writeFileSync(damaged, 'Package replaced after download')
  const expected = fs.readFileSync(path.join(folder, 'fixture.sha256'), 'utf8').slice(0, 64)
  const rejected = spawnSync(path.join(app, '.local/apply-update.exe'),
    [damaged, expected, String(process.pid)], { windowsHide: true, timeout: 15000 })
  assert.equal(rejected.status, 2, 'Final on-disk digest check')
  console.log('PASS Windows helper rejected a changed package before launch')
  const main = path.join(app, current.main)
  const args = [folder, next, name].map(value => JSON.stringify(value))
  fs.writeFileSync(path.join(app, 'src/update-key.js'), 'module.exports = ' + JSON.stringify(pem))
  fs.writeFileSync(main, '(' + offlineFeed.toString() + ')(' + args.join(',') + ')\n' + fs.readFileSync(main, 'utf8'))
  const profile = path.join(folder, 'upgrade-profile')
  const prefs = path.join(profile, 'preferences.json')
  const cache = path.join(folder, 'TapBeak', 'Updates')
  const stage = value => fs.writeFileSync(path.join(folder, 'fixture.stage'), value)
  fs.mkdirSync(profile)
  const initial = {
    language: 'es', shortcut: '', autoInsert: false, useGpu: false, historyEnabled: true,
    dictionary: [{ heard: 'tap beak', written: 'TapBeak' }],
    writingMode: 'Carta', writingModes: [{ name: 'Carta', instructions: 'Usa un saludo.' }]
  }
  fs.writeFileSync(prefs, JSON.stringify(initial))
  stage('bad')
  const sample = process.env.SPEECH_TEST_WAV
  await launch(root, profile, sample, false, async (run, wait) => {
    const phase = expected => wait(async () => (await run('window.dictation.getUpdates()')).phase === expected, expected)
    await run('openSettings.click(); openUpdates.click()')
    await wait(() => run('updatesDialog.open && !autoUpdates.disabled'), 'installed app')
    assert.ok(await run('!autoUpdates.checked'))
    await run('autoUpdates.click()')
    await phase('unverified')
    assert.equal(fs.existsSync(cache), false)
    stage('hold')
    await run('checkUpdates.click()')
    await wait(() => run('!updateProgress.hidden && updateProgress.value > 0'), 'downloading')
    await run('autoUpdates.click()')
    await phase('off')
    await wait(() => !fs.readdirSync(cache).length, 'partial cleanup')
    console.log('PASS rejected an invalid signature and cancelled an interrupted download')
    await run('autoUpdates.click()')
    await phase('downloading')
    await run('closeUpdates.click(); cancelSettings.click(); record.click()')
    await wait(() => run('record.classList.contains("recording")'), 'recording')
    stage('finish')
    await phase('ready')
    await run('setTimeout(() => window.close(), 100); true')
    await wait(() => run('/quit again|vuelve a salir/.test(document.querySelector("#status").textContent)'), 'deferred')
    assert.ok(await run('record.classList.contains("recording")'))
    assert.equal(metadata().version, current.version)
    if (sample) {
      await delay(6000)
      await run('record.click()')
      await wait(() => run('!openSettings.disabled'), 'transcription', 120000)
      assert.ok((await run('transcript.value')).trim())
    } else {
      await run('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))')
      await wait(() => run('!openSettings.disabled'), 'cancel recording')
    }
    console.log('PASS a verified update arriving mid-recording waits for a separate idle quit')
  })
  for (let i = 0; i < 200; i++) {
    await delay(100)
    if (metadata().version === next) break
  }
  assert.equal(metadata().version, next)
  stage('offline')
  await launch(root, profile, sample, false, async (run, wait) => {
    await wait(async () => (await run('window.dictation.getUpdates()')).phase === 'failed', 'offline')
    const saved = await run('window.dictation.getSettings()')
    for (const [key, value] of Object.entries(initial)) assert.deepEqual(saved[key], value, key)
    assert.equal(saved.autoUpdates, true)
    assert.equal((await run('window.dictation.getUpdates()')).version, next)
    if (sample) await dictate(run, wait)
    else assert.ok(await run('window.dictation.prepare().then(r => r.ready)'))
    await run('window.dictation.indicate("idle")')
    console.log('PASS signed test update, preference migration and offline engine after restart')
  })
}
