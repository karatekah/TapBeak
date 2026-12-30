import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { hash } from 'node:crypto'
import pkg from '../package.json' with { type: 'json' }
import lock from '../package-lock.json' with { type: 'json' }
import { verifyPackage } from '../src/update-signature.js'

assert.equal(pkg.version, lock.version)
assert.equal(pkg.version, lock.packages[''].version)
assert.equal(pkg.name, lock.name)
assert.equal(pkg.name, lock.packages[''].name)
assert.equal(pkg.productName, 'TapBeak')
assert.equal(pkg.license, 'MIT')
assert.equal(pkg.license, lock.packages[''].license)
const tag = 'v' + pkg.version
const name = pkg.productName + '-' + pkg.version + '-win-x64.exe'
const file = path.join('dist', name)
const digest = hash('sha256', fs.readFileSync(file))
const signature = file + '.sha256.sig'
assert.ok(fs.existsSync(signature), 'Sign the checked installer with npm run release:sign first')
assert.equal(verifyPackage(name, fs.readFileSync(file + '.sha256'), fs.readFileSync(signature)), digest)

const repo = 'https://github.com/karatekah/TapBeak'
assert.equal(pkg.repository.url, 'git+' + repo + '.git')
const download = repo + '/releases/download/' + tag + '/' + name
const latest = repo + '/releases/latest'
const body = []
for (const dir of ['docs', 'docs/es']) {
  const guide = dir === 'docs' ? 'README.md' : 'docs/es/README.md'
  const release = path.join(dir, 'RELEASES.md')
  for (const doc of [guide, release]) {
    const text = fs.readFileSync(doc, 'utf8')
    assert.ok(text.includes('](' + latest + ')'), doc + ' needs a stable download link')
    for (const [, url] of text.matchAll(/(?:src(?:set)?="|\]\()([^)"]+)/g)) {
      if (url.startsWith('https://') || url.startsWith('#')) continue
      const target = path.join(path.dirname(doc), url.split('#')[0])
      assert.ok(fs.existsSync(target), 'Broken link: ' + target)
    }
  }
  // Keep previous releases in the guide without republishing their download links.
  const notes = fs.readFileSync(release, 'utf8').split('<!-- release-history -->')[0].trim()
  assert.ok(notes.startsWith('# TapBeak ' + pkg.version + ' '), 'Unexpected release version in ' + release)
  // The repository may be ahead of GitHub Releases. Only pin links in the release draft.
  const stable = '[GitHub Releases](' + latest + ')'
  assert.ok(notes.includes(stable), 'Missing download link in current release notes')
  const label = dir === 'docs' ? 'Signature' : 'Firma'
  const links = '[' + name + '](' + download + ') · [SHA-256](' + download + '.sha256) · [' + label + '](' + download + '.sha256.sig)'
  const base = repo + '/blob/' + tag + '/' + dir + '/'
  body.push(notes.replace(stable, links).replace(/\]\(([^)]+)\)/g, (_, link) => '](' + new URL(link, base).href + ')'))
}
body.push('## SHA-256\n\n    ' + digest + '  ' + name)
const notes = path.join('dist', tag + '.md')
fs.writeFileSync(notes, body.join('\n\n---\n\n') + '\n')
console.log('Ready for review:', file, file + '.sha256', signature, notes)
