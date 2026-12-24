const { verifyCsrfToken, extractCsrfToken } = require('../utils/csrf');
const { ForbiddenError } = require('../../utils/errors');

function requireCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  const token = extractCsrfToken(req);

  if (!token) {
    return res.status(403).json({
      success: false,
      error: 'CSRF token required',
      code: 'CSRF_TOKEN_MISSING',
    });
  }

  if (!verifyCsrfToken(token)) {
    return res.status(403).json({
      success: false,
      error: 'Invalid CSRF token',
      code: 'CSRF_TOKEN_INVALID',
    });
  }

  next();
}

function csrfTokenHandler(req, res, next) {
  if (req.method === 'GET' && req.path === '/auth/csrf') {
    const { createSignedCsrfToken } = require('../utils/csrf');
    const token = createSignedCsrfToken();
    const { setCsrfCookie } = require('../../utils/cookies');
    setCsrfCookie(res, token, req.isProduction);
    return res.json({ success: true, csrfToken: token });
  }
  next();
}

module.exports = {
  requireCsrf,
  csrfTokenHandler,
};