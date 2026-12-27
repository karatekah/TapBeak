import { starterModes, parseModes, nameLimit, modeLimit, instructionLimit } from './writing-modes.mjs'

export function createModeEditor(label) {
  const picker = document.querySelector('#writingMode')
  const add = document.querySelector('#newMode')
  const edit = document.querySelector('#editMode')
  const dialog = document.querySelector('#modeEditor')
  const name = document.querySelector('#modeName')
  const instructions = document.querySelector('#instructions')
  const counter = document.querySelector('#instructionsCount')
  const error = document.querySelector('#modeError')
  const save = document.querySelector('#saveMode')
  const cancel = document.querySelector('#cancelMode')
  const remove = document.querySelector('#removeMode')
  const correction = label('Correction', 'Corrección')
  const removeLabel = label('Delete', 'Eliminar')
  let modes
  let legacy
  let index
  let confirming

  document.querySelector('#writingModeLabel').textContent = label('Writing mode', 'Modo de escritura')
  document.querySelector('#modeNameLabel').textContent = label('Mode name', 'Nombre del modo')
  document.querySelector('#instructionsLabel').textContent = label('Instructions', 'Instrucciones')
  document.querySelector('#modeHelp').textContent = label(
    'Save Settings to apply your changes to future dictations.',
    'Guarda los ajustes para aplicar los cambios a los próximos dictados.')
  add.querySelector('span').textContent = label('New', 'Nuevo')
  edit.textContent = label('Edit', 'Editar')
  cancel.textContent = label('Cancel', 'Cancelar')
  save.textContent = label('Done', 'Listo')
  name.maxLength = nameLimit
  instructions.maxLength = instructionLimit

  function show(selected) {
    picker.replaceChildren(new Option(correction, ''))
    for (const mode of modes) picker.add(new Option(mode.name, mode.name))
    picker.value = selected
    add.disabled = modes.length >= modeLimit
    add.title = add.disabled ? label('Mode limit reached', 'Límite de modos alcanzado') : ''
  }

  function resetError() {
    error.textContent = ''
    confirming = false
    remove.textContent = removeLabel
    counter.textContent = instructions.value.length + ' / ' + instructionLimit
    for (const field of [name, instructions]) {
      field.removeAttribute('aria-invalid')
      field.removeAttribute('aria-errormessage')
    }
  }
  function invalid(field, message) {
    error.textContent = message
    field.setAttribute('aria-invalid', 'true')
    field.setAttribute('aria-errormessage', error.id)
    field.focus()
  }
  function open(position) {
    index = position
    const basic = index === -1
    document.querySelector('#modeTitle').textContent = basic ? correction
      : modes[index] ? label('Edit mode', 'Editar modo') : label('New mode', 'Nuevo modo')
    document.querySelector('#modeNameField').hidden = basic
    name.disabled = basic
    name.value = modes[index]?.name ?? ''
    instructions.value = basic ? legacy : modes[index]?.instructions ?? ''
    instructions.required = !basic
    instructions.placeholder = basic
      ? label('Optional. Keep acronyms in uppercase.', 'Opcional. Mantén las siglas en mayúsculas.')
      : label('Describe the tone and format you want.', 'Describe el tono y el formato que quieres.')
    remove.hidden = !modes[index]
    resetError()
    dialog.showModal()
    if (basic) instructions.focus()
    else name.select()
  }
  add.addEventListener('click', () => open(modes.length))
  edit.addEventListener('click', () => open(picker.selectedIndex - 1))
  dialog.addEventListener('input', resetError)
  cancel.addEventListener('click', () => dialog.close())
  remove.addEventListener('click', () => {
    if (!confirming) {
      confirming = true
      remove.textContent = label('Confirm deletion', 'Confirmar borrado')
      return
    }
    modes.splice(index, 1)
    show('')
    dialog.close()
    picker.focus()
  })
  save.addEventListener('click', () => {
    resetError()
    const text = instructions.value.trim()
    if (index === -1) {
      legacy = text
    } else {
      const title = name.value.trim().normalize()
      if (!title) return invalid(name, label('Enter a name.', 'Escribe un nombre.'))
      if (!text) return invalid(instructions, label('Enter instructions.', 'Escribe las instrucciones.'))
      const next = modes.slice()
      next[index] = { name: title, instructions: text }
      const reserved = ['correction', 'corrección', 'direct dictation', 'dictado directo']
      if (reserved.includes(title.toLowerCase()) || parseModes(next, title).error) {
        return invalid(name, label('Choose a different name.', 'Elige otro nombre.'))
      }
      modes = next
      show(title)
    }
    dialog.close()
    picker.focus()
  })

  return {
    reset(values) {
      // Dialog edits stay in this draft until the enclosing Settings form is saved.
      legacy = values.instructions
      modes = values.writingModes?.slice() ?? starterModes(label)
      show(values.writingMode)
    },
    get values() {
      return { writingModes: modes, writingMode: picker.value, instructions: legacy }
    }
  }
}
