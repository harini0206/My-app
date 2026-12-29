const crypto = require('crypto');

/**
 * Generate a cryptographically random URL-safe token and its SHA-256 hash.
 */
function createSingleUseToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

module.exports = { createSingleUseToken, hashToken };
