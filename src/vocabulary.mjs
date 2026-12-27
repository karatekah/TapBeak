// Shared by the settings editor and the main process. Store only literal word pairs.
export const ruleLimit = 200
export const termLimit = 100

function valid(text) {
  return typeof text === 'string' && text.length <= termLimit &&
    text.trim() && !/[\p{Cc}\u2028\u2029]/u.test(text)
}

function key(text) {
  return text.replace(/\s+/gu, ' ').toLowerCase()
}

export function parseRules(rows = []) {
  const rules = []
  const seen = new Set()
  const error = (field, reason) => ({ error: 'dictionary', index: rules.length, field, reason })
  if (!Array.isArray(rows) || rows.length > ruleLimit) return error('heard', 'limit')
  for (const row of rows) {
    if (!valid(row?.heard)) return error('heard', 'empty')
    if (!valid(row.written)) return error('written', 'empty')
    const heard = row.heard.trim().normalize().replace(/\s+/gu, ' ')
    const id = key(heard)
    if (seen.has(id)) return error('heard', 'duplicate')
    seen.add(id)
    rules.push({ heard, written: row.written.trim() })
  }
  return { rules }
}

export function applyRules(text, rules) {
  if (!rules?.length) return text
  // One pass over the new phrase. Prefer a full name over a shorter alias at the
  // same position. The callback keeps replacement characters such as $& literal.
  const replacements = new Map(rules.map(({ heard, written }) => [key(heard), written]))
  const alternatives = [...replacements.keys()].sort((a, b) => b.length - a.length)
    .map(term => term.split(' ').map(RegExp.escape).join('\\s+')).join('|')
  const word = '[\\p{L}\\p{M}\\p{N}\\p{Pc}]'
  const phrases = new RegExp('(?<!' + word + ')(?:' + alternatives + ')(?!' + word + ')', 'giu')
  const normalized = text.normalize()
  const result = normalized.replace(phrases, match => replacements.get(key(match)) ?? match)
  return result === normalized ? text : result
}
