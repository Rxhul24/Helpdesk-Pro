const ACCESS_TOKEN_COOKIE = 'access_token';
const REFRESH_TOKEN_COOKIE = 'refresh_token';
const CSRF_COOKIE = 'csrf_token';

const COOKIE_DEFAULTS = {
  httpOnly: true,
  secure: false,
  sameSite: 'lax',
  path: '/',
};

const CSRF_COOKIE_DEFAULTS = {
  httpOnly: false,
  secure: false,
  sameSite: 'lax',
  path: '/',
};

function getCookieOptions(isProduction, isCsrf = false) {
  const defaults = isCsrf ? CSRF_COOKIE_DEFAULTS : COOKIE_DEFAULTS;
  return {
    ...defaults,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
  };
}

function resolveIsProduction(explicit) {
  if (typeof explicit === 'boolean') return explicit;
  return process.env.NODE_ENV === 'production';
}

function setAuthCookies(res, accessToken, refreshToken, isProduction) {
  const production = resolveIsProduction(isProduction);
  const accessOptions = getCookieOptions(production);
  const refreshOptions = getCookieOptions(production);
  const accessMaxAge = 15 * 60 * 1000;
  const refreshMaxAge = 7 * 24 * 60 * 60 * 1000;

  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
    ...accessOptions,
    maxAge: accessMaxAge,
  });

  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
    ...refreshOptions,
    maxAge: refreshMaxAge,
  });
}

function clearAuthCookies(res, isProduction) {
  const production = resolveIsProduction(isProduction);
  const options = getCookieOptions(production);

  res.clearCookie(ACCESS_TOKEN_COOKIE, {
    ...options,
    maxAge: 0,
  });

  res.clearCookie(REFRESH_TOKEN_COOKIE, {
    ...options,
    maxAge: 0,
  });
}

function setCsrfCookie(res, token, isProduction) {
  const production = resolveIsProduction(isProduction);
  const options = getCookieOptions(production, true);
  const maxAge = 24 * 60 * 60 * 1000;

  res.cookie('csrf_token', token, {
    ...options,
    maxAge,
  });
}

function clearCsrfCookie(res, isProduction) {
  const production = resolveIsProduction(isProduction);
  const options = getCookieOptions(production, true);
  res.clearCookie('csrf_token', {
    ...options,
    maxAge: 0,
  });
}

function getCsrfToken(req) {
  return req.cookies?.csrf_token;
}

function isProductionEnv() {
  return process.env.NODE_ENV === 'production';
}

module.exports = {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  CSRF_COOKIE,
  setAuthCookies,
  clearAuthCookies,
  setCsrfCookie,
  clearCsrfCookie,
  getCsrfToken,
  isProductionEnv,
  resolveIsProduction,
  getCookieOptions,
};