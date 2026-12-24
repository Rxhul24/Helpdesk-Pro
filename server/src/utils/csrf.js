const crypto = require('crypto');
const { config } = require('../../config/env');

const CSRF_SECRET = config.csrf.secret;
const CSRF_TOKEN_LENGTH = 32;

function generateCsrfToken() {
  return crypto.randomBytes(CSRF_TOKEN_LENGTH).toString('base64url');
}

function signCsrfToken(token) {
  const hmac = crypto.createHmac('sha256', CSRF_SECRET);
  hmac.update(token);
  return hmac.digest('base64url');
}

function createSignedCsrfToken() {
  const token = generateCsrfToken();
  const signature = signCsrfToken(token);
  return `${token}.${signature}`;
}

function verifyCsrfToken(signedToken) {
  if (!signedToken || typeof signedToken !== 'string') {
    return false;
  }

  const parts = signedToken.split('.');
  if (parts.length !== 2) {
    return false;
  }

  const [token, signature] = parts;
  const expectedSignature = signCsrfToken(token);

  const signatureBuffer = Buffer.from(signature, 'base64url');
  const expectedBuffer = Buffer.from(expectedSignature, 'base64url');

  // timingSafeEqual requires equal-length buffers; different lengths = invalid token
  if (signatureBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
}

function extractCsrfToken(req) {
  const headerToken = req.headers['x-csrf-token'];
  const cookieToken = req.cookies?.csrf_token;

  return headerToken || cookieToken;
}

module.exports = {
  generateCsrfToken,
  signCsrfToken,
  createSignedCsrfToken,
  verifyCsrfToken,
  extractCsrfToken,
  CSRF_SECRET,
};