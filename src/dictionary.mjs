import { parseRules, ruleLimit, termLimit } from './vocabulary.mjs'

export function createDictionary(label, error) {
  const template = document.querySelector('#ruleRow')
  const list = document.querySelector('#ruleList')
  const add = document.querySelector('#addRule')
  const count = document.querySelector('#ruleCount')
  const heard = label('Recognized text', 'Texto reconocido')
  const written = label('Replace with', 'Reemplazar por')
  const remove = label('Delete rule', 'Eliminar regla')
  document.querySelector('#dictionaryTab').textContent = label('Dictionary', 'Diccionario')
  document.querySelector('#dictionaryHelp').textContent = label(
    'Replace whole words or phrases in new dictations. Rules work offline, without AI.',
    'Sustituye palabras o frases completas en los nuevos dictados. Funciona sin conexión y sin IA.')
  document.querySelector('#heardTitle').textContent = heard
  document.querySelector('#writtenTitle').textContent = written
  add.querySelector('span').textContent = label('Add rule', 'Añadir regla')

  function clearError() {
    const invalid = list.querySelector('[aria-invalid]')
    if (!invalid) return
    invalid.removeAttribute('aria-invalid')
    invalid.removeAttribute('aria-describedby')
    error.textContent = ''
  }

  function updateCount() {
    const next = entries().length + ' / ' + ruleLimit
    if (count.textContent !== next) count.textContent = next
    add.disabled = list.children.length >= ruleLimit
  }

  function update() {
    updateCount()
    Array.from(list.children).forEach((row, i) => {
      const suffix = ' ' + (i + 1)
      row.querySelector('.heard').setAttribute('aria-label', heard + suffix)
      row.querySelector('.written').setAttribute('aria-label', written + suffix)
      row.querySelector('button').setAttribute('aria-label', remove + suffix)
    })
  }

  function append(rule = {}) {
    const row = template.content.firstElementChild.cloneNode(true)
    for (const field of ['heard', 'written']) {
      const input = row.querySelector('.' + field)
      input.maxLength = termLimit
      input.placeholder = field === 'heard' ? 'tap beak' : 'TapBeak'
      input.value = rule[field] || ''
    }
    const button = row.querySelector('button')
    button.title = remove
    button.addEventListener('click', () => {
      clearError()
      const next = row.nextElementSibling || row.previousElementSibling
      row.remove()
      if (!next) append()
      update()
      const target = next || list.firstElementChild
      target.querySelector('.heard').focus()
    })
    list.append(row)
  }

  list.addEventListener('input', () => {
    clearError()
    updateCount()
  })
  add.addEventListener('click', () => {
    const blank = [...list.children].find(row =>
      !row.querySelector('.heard').value.trim() && !row.querySelector('.written').value.trim())
    if (blank) return blank.querySelector('.heard').focus()
    append()
    update()
    list.lastElementChild.querySelector('.heard').focus()
  })

  function entries() {
    return [...list.children].filter(row =>
      row.querySelector('.heard').value.trim() || row.querySelector('.written').value.trim())
  }

  return {
    reset(rules) {
      list.replaceChildren()
      for (const rule of rules) append(rule)
      if (!rules.length) append()
      update()
    },
    read() {
      return parseRules(entries().map(row => ({
        heard: row.querySelector('.heard').value,
        written: row.querySelector('.written').value
      })))
    },
    report({ field, index, reason }) {
      clearError()
      error.textContent = reason === 'duplicate'
        ? label('This phrase already has a rule.', 'Ya hay una regla para esta frase.')
        : label('Complete both fields with a single line of text.', 'Completa ambos campos con una línea de texto.')
      const input = entries()[index].querySelector('.' + field)
      input.setAttribute('aria-invalid', 'true')
      input.setAttribute('aria-describedby', error.id)
      input.focus()
    }
  }
}
