export const modeLimit = 20
export const nameLimit = 40
export const instructionLimit = 500

function templates(label) {
  return [
    {
      name: label('Short message', 'Mensaje breve'),
      instructions: label('Write a short, friendly chat message. Keep only the essential information.',
        'Escribe un mensaje de chat breve y cercano. Conserva solo la información esencial.'),
      example: label('Luis, can you check the contract today?', 'Luis, ¿revisas hoy el contrato?')
    },
    {
      name: label('Email', 'Correo'),
      instructions: label('Write a concise email with a greeting, the message and a polite closing. Do not add a signature.',
        'Redacta un correo breve con saludo, mensaje y despedida cordial. No añadas firma.'),
      example: label('Hello Luis,\n\nCould you review the contract today?\n\nThank you.',
        'Hola, Luis:\n\n¿Podrías revisar el contrato hoy?\n\nMuchas gracias.')
    },
    {
      name: label('Formal', 'Formal'),
      instructions: label('Use a formal, professional tone and complete sentences. Avoid slang and contractions.',
        'Usa un tono formal y profesional, tratamiento de usted y oraciones completas. Evita expresiones coloquiales.'),
      example: label('Dear Luis, I would appreciate it if you could review the contract today.',
        'Luis, le agradecería que revisara el contrato hoy.')
    }
  ]
}

export function starterModes(label) {
  return templates(label).map(({ name, instructions }) => ({ name, instructions }))
}

export function modeExamples(language, style) {
  if (language !== 'en' && language !== 'es') return
  // UI and dictation can use different languages. Never guess an example from a user-defined name.
  const index = templates((en, es) => [en, es]).findIndex(mode => mode.instructions.includes(style))
  const spanish = language === 'es'
  const raw = spanish ? 'hola Luis podrías revisar el contrato hoy gracias' : 'hey Luis can you check the contract today thanks'
  const localized = templates((en, es) => spanish ? es : en)
  if (index >= 0) return { raw, instructions: localized[index].instructions, samples: [localized[index]] }
  // Contrast two formats for the same fictional sentence. Never use other saved modes or past dictations.
  const formats = spanish
    ? ['Escribe un mensaje breve.', 'Redacta un correo con saludo y despedida.']
    : ['Write a short message.', 'Write an email with a greeting and a closing.']
  return {
    raw, instructions: style,
    samples: formats.map((instructions, i) => ({ instructions, example: localized[i].example }))
  }
}

export function parseModes(rows, selected = '') {
  // A missing list is a pre-v1.0.4 profile. An empty list is a user's choice.
  const invalid = { error: 'writingMode' }
  if (rows === undefined && selected === '') return { writingMode: '', writingModes: undefined }
  if (!Array.isArray(rows) || rows.length > modeLimit) return invalid
  const names = new Set()
  const writingModes = []
  for (const row of rows) {
    if (typeof row?.name !== 'string' || typeof row.instructions !== 'string') return invalid
    const name = row.name.trim().normalize()
    const instructions = row.instructions.trim()
    if (!name || name.length > nameLimit || /\p{Cc}/u.test(name) ||
        !instructions || instructions.length > instructionLimit || instructions.includes('\0')) return invalid
    const key = name.toLowerCase()
    if (names.has(key)) return invalid
    names.add(key)
    writingModes.push({ name, instructions })
  }
  if (selected !== '' && !writingModes.some(mode => mode.name === selected)) return invalid
  return { writingModes, writingMode: selected }
}
