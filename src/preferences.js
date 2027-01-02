const fs = require('node:fs')
const path = require('node:path')
const { models, languages } = require('./models')
const { localName } = require('./ollama')
const { parseRules } = require('./vocabulary.mjs')
const { parseModes } = require('./writing-modes.mjs')

const modifiers = ['Control+Shift', 'Control+Alt', 'Alt+Shift']
const keys = ['Space', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
  ...Array.from({ length: 11 }, (_, i) => 'F' + (i + 1))]
const shortcuts = new Set(modifiers.flatMap(combo => keys.map(key => combo + '+' + key)))

function preferences(values, dictionary = parseRules(values?.dictionary).rules || [],
  modes = parseModes(values?.writingModes, values?.writingMode)) {
  const textModel = localName(values?.textModel) ? values.textModel : ''
  const model = models.find(item => item.id === values?.model) ?? models.find(item => item.id === 'base')
  const language = languages.includes(values?.language) ? values.language : 'es'
  return {
    assistantShortcut: values?.assistantShortcut === true,
    autoInsert: values?.autoInsert === true,
    autoUpdates: values?.autoUpdates === true,
    closeToTray: values?.closeToTray === true,
    historyEnabled: values?.historyEnabled === true,
    useGpu: values?.useGpu === true,
    model: model.id,
    language: model.languages.includes(language) ? language : 'auto',
    dictionary,
    textModel,
    improveText: values?.improveText === true && Boolean(textModel) && !modes.error,
    writingMode: modes.writingMode || '',
    writingModes: modes.writingModes,
    instructions: typeof values?.instructions === 'string' && values.instructions.length <= 500 &&
      !values.instructions.includes('\0') ? values.instructions.trim() : '',
    microphoneId: typeof values?.microphoneId === 'string' && values.microphoneId.length <= 256
      ? values.microphoneId : '',
    shortcut: shortcuts.has(values?.shortcut) || values?.shortcut === '' ? values.shortcut : 'Control+Shift+Space'
  }
}

// Keep the original Chromium profile so microphone IDs remain valid.
function selectProfile(appData, userData) {
  if (userData !== path.join(appData, 'TapBeak') ||
      fs.existsSync(path.join(userData, 'preferences.json'))) return userData
  const previous = path.join(appData, 'SpeechToText')
  return fs.existsSync(path.join(previous, 'preferences.json')) ? previous : userData
}

function suggestedLanguage(locale) {
  if (!locale) return 'auto'
  try {
    const code = new Intl.Locale(locale).language
    // Whisper uses the older language tokens for these Windows locales.
    const language = { nb: 'no', fil: 'tl', jv: 'jw' }[code] || code
    return languages.includes(language) ? language : 'auto'
  } catch {
    return 'auto'
  }
}

function readPreferences(file, locale) {
  try {
    return preferences(JSON.parse(fs.readFileSync(file, 'utf8')))
  } catch (error) {
    // Only a fresh profile should enable external typing by default.
    if (error.code !== 'ENOENT') return preferences()
    return { ...preferences({ autoInsert: true, language: suggestedLanguage(locale) }), firstRun: true }
  }
}

function savePreferences(file, values) {
  const next = preferences(values)
  writePreferences(file, next)
  return next
}

function writePreferences(file, next) {
  const temporary = file + '.tmp'
  fs.writeFileSync(temporary, JSON.stringify(next, null, 2) + '\n')
  fs.renameSync(temporary, file)
}

function openSettings(file, keyboard, toggle, assist, locale) {
  const combo = 'Control+Shift+Enter'
  let current = readPreferences(file, locale)
  let registered = Boolean(current.shortcut && keyboard.register(current.shortcut, toggle))

  let assistantRegistered = current.assistantShortcut && keyboard.register(combo, assist)

  function get() {
    return { ...current, firstRun: current.firstRun === true, registered, assistantRegistered }
  }

  function save(values) {
    const model = models.find(item => item.id === values.model)
    if (model && values.language !== undefined && !model.languages.includes(values.language)) {
      return { error: 'language' }
    }
    const validation = parseRules(values.dictionary)
    if (validation.error) return validation
    const modes = parseModes(values.writingModes, values.writingMode)
    if (modes.error) return modes
    // Only the dedicated dialogs can change consent, never a stale settings form.
    const next = preferences({
      ...values, historyEnabled: current.historyEnabled, autoUpdates: current.autoUpdates
    }, validation.rules, modes)
    const changed = next.shortcut !== current.shortcut
    // Keep the working binding until both Windows and the profile accept the change.
    const acquired = Boolean((changed || !registered) && next.shortcut && keyboard.register(next.shortcut, toggle))
    if (changed && next.shortcut && !acquired) return null
    const enable = next.assistantShortcut && !assistantRegistered
    if (enable && !keyboard.register(combo, assist)) {
      if (acquired) keyboard.unregister(next.shortcut)
      return { error: 'assistant' }
    }
    try {
      writePreferences(file, next)
    } catch (error) {
      if (acquired) keyboard.unregister(next.shortcut)
      if (enable) keyboard.unregister(combo)
      throw error
    }
    if (assistantRegistered && !next.assistantShortcut) keyboard.unregister(combo)
    assistantRegistered = next.assistantShortcut
    if (changed && registered) keyboard.unregister(current.shortcut)
    registered = acquired || (!changed && registered)
    current = next
    return get()
  }

  function setHistoryEnabled(enabled) {
    if (typeof enabled !== 'boolean' || current.firstRun) throw new Error('Invalid history choice')
    current = savePreferences(file, { ...current, historyEnabled: enabled })
    return current.historyEnabled
  }

  function setAutoUpdates(enabled) {
    if (typeof enabled !== 'boolean' || current.firstRun) throw new Error('Invalid update choice')
    current = savePreferences(file, { ...current, autoUpdates: enabled })
    return current.autoUpdates
  }

  return { get, save, setHistoryEnabled, setAutoUpdates }
}

module.exports = { selectProfile, readPreferences, savePreferences, openSettings, modifiers, keys }
