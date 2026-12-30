const { verify } = require('node:crypto')

// Authenticate the exact bytes, including the version, architecture and final LF.
function verifyPackage(name, checksum, signature, key = require('./update-key')) {
  const digest = checksum.subarray(0, 64).toString('utf8')
  if (!/^[0-9a-f]{64}$/.test(digest) || !checksum.equals(Buffer.from(digest + '  ' + name + '\n')) ||
      signature.length !== 64 || !verify(null, checksum, key, signature)) {
    throw new Error('Invalid TapBeak update signature')
  }
  return digest
}

module.exports = { verifyPackage }
