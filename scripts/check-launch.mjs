import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

// Use a disposable profile and only Chromium's simulated microphone.
export async function launch(root, profile, sample, configure, check) {
  const args = ['--user-data-dir=' + profile, '--remote-debugging-port=0',
    '--disable-background-networking', '--use-fake-device-for-media-stream']
  if (configure) args.push('--configure')
  if (sample) args.push('--use-file-for-fake-audio-capture=' + path.resolve(sample) + '%noloop')
  const started = performance.now()
  const child = spawn(path.join(root, 'TapBeak.exe'), args, { cwd: root, windowsHide: true })
  const exited = once(child, 'exit')
  let socket
  try {
    let log = ''
    child.stderr.on('data', chunk => { log = (log + chunk).slice(-8192) })
    const wait = async (read, context, limit = 20000) => {
      const end = Date.now() + limit
      while (Date.now() < end && child.exitCode === null) {
        const result = await read()
        if (result) return result
        await delay(100)
      }
      throw new Error('Timed out: ' + context + ' ' + log.slice(-400))
    }
    const port = await wait(() => log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1], 'test port')
    const origin = '127.0.0.1:' + port
    const url = pathToFileURL(path.join(root, 'resources/app/src/index.html')).href
    const target = await wait(async () => {
      const pages = await fetch('http://' + origin + '/json/list', { redirect: 'error' }).then(r => r.json())
      return pages.find(page => page.url === url)
    }, 'packaged window')
    assert.equal(new URL(target.webSocketDebuggerUrl).host, origin)
    socket = new WebSocket(target.webSocketDebuggerUrl)
    await once(socket, 'open')
    let id = 0
    async function run(expression) {
      const request = ++id
      const reply = new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('Renderer timeout: ' + expression.slice(0, 100) + ' ' + log.slice(-300)))
        }, 5000)
        socket.onmessage = event => {
          const data = JSON.parse(event.data)
          if (data.id !== request) return
          clearTimeout(timer)
          if (data.error || data.result.exceptionDetails) reject(new Error('Renderer check failed'))
          else resolve(data.result.result.value)
        }
      })
      socket.send(JSON.stringify({ id: request, method: 'Runtime.evaluate',
        params: { expression, returnByValue: true, awaitPromise: true, userGesture: true } }))
      return reply
    }
    await wait(() => run('!!document.querySelector("#openHistory:enabled")'), 'preferences')
    await check(run, wait, started)
    await run('setTimeout(() => window.close(), 100); true')
    await Promise.race([exited, delay(10000, null, { ref: false })])
    assert.equal(child.exitCode, 0)
  } finally {
    socket?.close()
    if (child.exitCode === null) child.kill()
    await exited
  }
}

export async function dictate(run, wait) {
  await run('record.click()')
  await wait(() => run('record.classList.contains("recording")'), 'sample')
  await delay(6000)
  const stop = performance.now()
  await run('record.click()')
  await wait(() => run('!openSettings.disabled'), 'transcription', 120000)
  const result = await run('transcript.value')
  assert.ok(result.trim())
  console.log('Transcribed sample in', Math.round(performance.now() - stop), 'ms')
  return result
}

export async function checkLaunch(root, profile) {
  fs.mkdirSync(profile, { recursive: true })
  const prefs = path.join(profile, 'preferences.json')
  const history = path.join(profile, 'history.bin')
  const plugin = path.join(root, 'resources/app/.local/gpu/ggml-vulkan.dll')
  // Upgrade a v1.0 profile with a fixed language and external typing disabled.
  fs.writeFileSync(prefs, JSON.stringify({
    language: 'es', shortcut: '', autoInsert: false, instructions: 'Preserve SQL.'
  }))
  const sample = process.env.SPEECH_TEST_WAV
  await launch(root, profile, sample, true, async (run, wait, started) => {
    await wait(() => run('!settings.hidden'), 'initial settings')
    assert.equal(await run('document.title'), 'TapBeak')
    assert.ok(await run('document.querySelector("header img").naturalWidth > 0'))
    console.log('Settings ready in', Math.round(performance.now() - started), 'ms')
    assert.ok(await run('welcome.hidden && !autoInsert.checked && !improveText.checked && !assistantKey.checked && language.value === "es" && !modifiers.value'))
    assert.ok(await run('!useGpu.checked && lastRecognition.hidden'))
    await run('recognitionTab.click(); useGpu.click()')
    await run('textTab.click(); editMode.click()')
    assert.equal(await run('instructions.value'), 'Preserve SQL.')
    await run('cancelMode.click(); newMode.click(); modeName.value = "Project"; instructions.value = "Keep the project name."; saveMode.click()')
    await run('dictionaryTab.click(); ruleList.querySelector(".heard").value = "tap beak"; ruleList.querySelector(".written").value = "TapBeak"')
    await run('saveSettings.click()')
    await wait(() => run('settings.hidden'), 'save')
    const saved = JSON.parse(fs.readFileSync(prefs, 'utf8'))
    assert.deepEqual(saved.dictionary, [{ heard: 'tap beak', written: 'TapBeak' }])
    assert.equal(saved.shortcut, '')
    assert.equal(saved.autoInsert, false)
    assert.equal(saved.historyEnabled, false)
    assert.equal(saved.language, 'es')
    assert.equal(saved.useGpu, true)
    assert.equal(saved.instructions, 'Preserve SQL.')
    assert.equal(saved.improveText, false)
    assert.equal(saved.writingMode, 'Project')
    assert.deepEqual(saved.writingModes.at(-1), { name: 'Project', instructions: 'Keep the project name.' })
    console.log('PASS packaged v1.0 settings migration, writing modes and personal dictionary')
    assert.ok(await run('window.dictation.prepare().then(r => r.ready)'))
    await run('window.dictation.indicate("idle")')
    for (let i = 0; i < 3; i++) {
      await run('record.click()')
      await wait(() => run('record.classList.contains("recording")'), 'recording')
      await run('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))')
      await wait(() => run('!openSettings.disabled && !transcript.value'), 'cancel')
    }
    if (sample) {
      const result = await dictate(run, wait)
      const stats = await run('lastRecognition.textContent')
      assert.match(stats, process.env.SPEECH_REQUIRE_GPU === '1' ? /GPU/ : /GPU|CPU/)
      console.log('PASS packaged recognition:', stats)
      assert.ok(!fs.readFileSync(prefs, 'utf8').includes(result))
      assert.equal(fs.existsSync(history), false)
    }
    const engine = path.join(root, 'resources/app/.local/whisper-cli.exe')
    fs.renameSync(engine, engine + '.disabled')
    try {
      await run('record.click()')
      await wait(() => run('document.querySelector("#status").classList.contains("error")'), 'missing engine')
      assert.match(await run('document.querySelector("#status").textContent'), /reinstal(l|a) TapBeak/i)
      console.log('PASS packaged recovery instructions for a missing engine')
    } finally {
      fs.renameSync(engine + '.disabled', engine)
    }
  })
  console.log('PASS packaged startup, preferences, offline readiness, cancellation and clean exit')

  if (!sample) return
  const restart = check => launch(root, profile, sample, false, async (run, wait) => {
    assert.equal(await run('transcript.value'), '')
    assert.equal(await run('quickMode.value'), 'direct')
    await run('openRecognition.click()')
    assert.ok(await run('useGpu.checked && lastRecognition.hidden'))
    await run('cancelSettings.click()')
    await run('openSettings.click(); textTab.click(); editMode.click()')
    assert.ok(await run('modeName.value === "Project" && instructions.value === "Keep the project name."'))
    await run('cancelMode.click(); cancelSettings.click()')
    await run('openHistory.click()')
    await wait(() => run('historyDialog.open && !closeHistory.disabled'), 'open history')
    assert.equal(await run('historyError.textContent'), '')
    await check(run, wait)
  })
  let phrase
  await restart(async (run, wait) => {
    assert.ok(await run('!historyEnabled.checked && !historyList.childElementCount'))
    await run('historyEnabled.click()')
    await wait(() => run('historyEnabled.checked && !historyEnabled.disabled'), 'enable history')
    await run('closeHistory.click()')
    // Only the disposable extraction is modified. The CPU runtime must remain self-contained.
    fs.renameSync(plugin, plugin + '.disabled')
    try {
      phrase = await dictate(run, wait)
      const stats = await run('lastRecognition.textContent')
      assert.match(stats, /CPU/)
      console.log('PASS packaged dictation without the GPU plugin:', stats)
    } finally {
      fs.renameSync(plugin + '.disabled', plugin)
    }
    assert.ok(!fs.readFileSync(history).includes(Buffer.from(phrase)))
    assert.ok(!fs.readFileSync(prefs, 'utf8').includes(phrase))
  })
  await restart(async (run, wait) => {
    assert.ok(await run('historyEnabled.checked && historyList.childElementCount === 1'))
    await run('historyList.querySelector(".appendEntry").click()')
    assert.equal(await run('transcript.value'), phrase)
    await run('openHistory.click()')
    await wait(() => run('!clearHistory.hidden && !clearHistory.disabled'), 'saved entry')
    await run('clearHistory.click(); confirmDelete.click()')
    await wait(() => run('clearHistory.hidden && !confirmHistory.open'), 'clear history')
    assert.equal(await run('transcript.value'), phrase)
  })
  await restart(async run => {
    assert.ok(await run('historyEnabled.checked && !historyList.childElementCount'))
    assert.equal(fs.existsSync(history), false)
  })
  console.log('PASS writing mode persistence, history off by default, encrypted opt-in, recovery and deletion across app restarts')
}
