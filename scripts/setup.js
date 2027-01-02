const { mkdirSync } = require('node:fs')
const path = require('node:path')
const { library } = require('../src/models')
const { installWhisper } = require('./whisper-runtime')
const { installTranscribe } = require('./transcribe-runtime')
const { prepareSpeakers } = require('./speaker-runtime')

if (process.platform !== 'win32' || process.arch !== 'x64') {
  throw new Error('TapBeak requires Windows x64.')
}

require('./build-input')

const directory = path.join(__dirname, '..', '.local')
mkdirSync(directory, { recursive: true })

installWhisper(directory, { download: true })
installTranscribe(directory, { download: true })
prepareSpeakers()

console.log('Preparing Whisper Base…')
library.install('base', percent => process.stdout.write('\rDownloading Base: ' + percent + '%'))
  .then(() => console.log('\nReady for offline dictation. Run npm start.'))
  .catch(error => {
    console.error('\nCould not install Base. Retry in Settings or run npm run setup again.', error.message)
    process.exitCode = 1
  })
