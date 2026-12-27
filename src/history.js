const fs = require('node:fs/promises')
const { randomUUID } = require('node:crypto')
const historyLimit = 100

function openHistory(file, storage) {
  const temporary = file + '.tmp'

  async function list() {
    let bytes
    try {
      bytes = await fs.readFile(file)
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw error
    }
    const { result } = await storage.decryptStringAsync(bytes)
    const entries = JSON.parse(result)
    if (!Array.isArray(entries) || entries.length > historyLimit ||
        !entries.every(entry => typeof entry?.id === 'string' && typeof entry.text === 'string') ||
        new Set(entries.map(entry => entry.id)).size !== entries.length) {
      throw new Error('Invalid history file')
    }
    return entries
  }

  async function write(entries) {
    if (!await storage.isAsyncEncryptionAvailable()) throw new Error('History protection unavailable')
    const bytes = await storage.encryptStringAsync(JSON.stringify(entries))
    try {
      await fs.writeFile(temporary, bytes)
      await fs.rename(temporary, file)
    } catch (error) {
      await fs.rm(temporary, { force: true }).catch(() => {})
      throw error
    }
  }

  async function append(text) {
    const entries = await list()
    entries.unshift({ id: randomUUID(), text })
    await write(entries.slice(0, historyLimit))
  }

  async function clear() {
    await fs.rm(temporary, { force: true })
    await fs.rm(file, { force: true })
  }

  async function remove(id) {
    const entries = await list()
    const remaining = entries.filter(entry => entry.id !== id)
    if (entries.length === remaining.length) throw new Error('Unknown dictation')
    if (remaining.length) await write(remaining)
    else await clear()
  }

  // Keep disk operations in request order, even across a renderer reload.
  let pending = Promise.resolve()
  function queue(operation) {
    const result = pending.then(operation)
    pending = result.then(() => {}, () => {})
    return result
  }
  return {
    list: () => queue(list),
    append: text => queue(() => append(text)),
    remove: id => queue(() => remove(id)),
    clear: () => queue(clear)
  }
}

module.exports = { openHistory, historyLimit }
