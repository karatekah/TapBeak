const { applyRules } = require('./vocabulary.mjs')

function createDictation(input, transcribe, improve, history) {
  let active

  // The first command owns the destination and settings until the take ends.
  function start(external, options) {
    if (!active) {
      active = { target: external ? input.capture().catch(() => false) : null, options }
    }
    return active.options
  }

  function reset() {
    active?.processing?.abort()
    if (active?.target) input.clear()
    active = undefined
  }

  async function finish(samples) {
    const take = active
    const result = {}
    const text = await transcribe(samples, take?.options, stats => { result.recognition = stats })
    result.text = text
    if (!text) return result
    if (take?.options?.improveText && active === take) {
      take.processing = new AbortController()
      try {
        const edited = await improve(text, take.options, take.processing.signal)
        if (!edited?.trim()) result.fallback = true
        else if (edited !== text) {
          result.text = edited
          result.original = text
        }
      } catch {
        result.fallback = true
      }
    }
    const written = applyRules(result.text, take?.options?.dictionary)
    if (written !== result.text) {
      result.text = written
      result.dictionaryApplied = true
      if (written !== text) result.original = text
      else delete result.original
    }
    if (take?.target) {
      // A line break can submit a message in another app. Keep paragraphs in the editor.
      const sent = !/[\r\n\u2028\u2029]/u.test(result.text) && await take.target &&
        active === take && await input.insert(result.text).catch(() => false)
      result.delivery = sent ? 'sent' : 'manual'
    }
    if (take?.options?.historyEnabled && active === take && result.text.trim()) {
      try {
        await history.append(result.text)
      } catch {
        // The editor and delivery status must survive a storage failure.
        result.historyError = true
      }
    }
    return result
  }

  return { start, reset, finish }
}

module.exports = { createDictation }
