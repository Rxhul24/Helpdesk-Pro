const { ValidationError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError } = require('../utils/errors');
const { setAuthCookies, clearAuthCookies, setCsrfCookie, clearCsrfCookie, getCsrfToken, resolveIsProduction, getCookieOptions, isProductionEnv } = require('../utils/cookies');

describe('ValidationError', () => {
  test('ValidationError without details', () => {
    const err = new ValidationError('Validation failed');
    expect(err.name).toBe('ValidationError');
    expect(err.statusCode).toBe(400);
    expect(err.status).toBe(400);
    expect(err.message).toBe('Validation failed');
    expect(err.details).toBeNull();
    expect(err.errors).toEqual({});
    expect(err.isOperational).toBe(true);
  });

  test('ValidationError with array of string details', () => {
    const details = ['Email is required', 'Password too short'];
    const err = new ValidationError('Validation failed', details);
    expect(err.name).toBe('ValidationError');
    expect(err.details).toEqual(details);
    expect(err.errors).toEqual({
      '0': { message: 'Email is required' },
      '1': { message: 'Password too short' },
    });
    // Mongoose compatibility: Object.values(err.errors) should work
    const messages = Object.values(err.errors).map(e => e.message);
    expect(messages).toEqual(['Email is required', 'Password too short']);
  });

  test('ValidationError with object of structured details', () => {
    const details = { email: 'Invalid email format', password: 'Must be at least 8 characters' };
    const err = new ValidationError('Validation failed', details);
    expect(err.name).toBe('ValidationError');
    expect(err.details).toEqual(details);
    expect(err.errors).toEqual({
      email: { message: 'Invalid email format' },
      password: { message: 'Must be at least 8 characters' },
    });
    const messages = Object.values(err.errors).map(e => e.message);
    expect(messages).toContain('Invalid email format');
    expect(messages).toContain('Must be at least 8 characters');
  });

  test('Mongoose-style ValidationError compatibility', () => {
    // Simulate Mongoose ValidationError structure
    const mongooseError = new ValidationError('Validation failed', {
      email: { message: 'Email is required', name: 'ValidatorError' },
      password: { message: 'Password too short', name: 'ValidatorError' },
    });
    expect(mongooseError.name).toBe('ValidationError');
    expect(mongooseError.errors).toEqual({
      email: { message: 'Email is required' },
      password: { message: 'Password too short' },
    });
    // errorHandler.js uses: Object.values(err.errors).map(e => e.message)
    const messages = Object.values(mongooseError.errors).map(e => e.message);
    expect(messages).toEqual(['Email is required', 'Password too short']);
  });

  test('Other error classes maintain compatibility', () => {
    const unauthorized = new UnauthorizedError('Invalid token');
    expect(unauthorized.name).toBe('UnauthorizedError');
    expect(unauthorized.statusCode).toBe(401);

    const forbidden = new ForbiddenError('Access denied');
    expect(forbidden.name).toBe('ForbiddenError');
    expect(forbidden.statusCode).toBe(403);

    const notFound = new NotFoundError('User not found');
    expect(notFound.name).toBe('NotFoundError');
    expect(notFound.statusCode).toBe(404);

    const conflict = new ConflictError('Email exists');
    expect(conflict.name).toBe('ConflictError');
    expect(conflict.statusCode).toBe(409);
  });
});

describe('Cookies - resolveIsProduction', () => {
  test('explicit true returns true', () => {
    expect(resolveIsProduction(true)).toBe(true);
  });

  test('explicit false returns false', () => {
    expect(resolveIsProduction(false)).toBe(false);
  });

  test('undefined uses NODE_ENV', () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    expect(resolveIsProduction(undefined)).toBe(true);
    process.env.NODE_ENV = 'development';
    expect(resolveIsProduction(undefined)).toBe(false);
    process.env.NODE_ENV = original;
  });

  test('non-boolean explicit values are treated as falsy', () => {
    expect(resolveIsProduction('production')).toBe(false);
    expect(resolveIsProduction(null)).toBe(false);
  });
});

describe('Cookies - getCookieOptions', () => {
  test('production auth cookies have secure=true, sameSite=strict', () => {
    const options = getCookieOptions(true);
    expect(options.secure).toBe(true);
    expect(options.sameSite).toBe('strict');
    expect(options.httpOnly).toBe(true);
    expect(options.path).toBe('/');
  });

  test('development auth cookies have secure=false, sameSite=lax', () => {
    const options = getCookieOptions(false);
    expect(options.secure).toBe(false);
    expect(options.sameSite).toBe('lax');
    expect(options.httpOnly).toBe(true);
    expect(options.path).toBe('/');
  });

  test('CSRF cookies always have httpOnly=false', () => {
    const devOptions = getCookieOptions(false, true);
    const prodOptions = getCookieOptions(true, true);
    expect(devOptions.httpOnly).toBe(false);
    expect(prodOptions.httpOnly).toBe(false);
    expect(devOptions.secure).toBe(false);
    expect(prodOptions.secure).toBe(true);
    expect(devOptions.sameSite).toBe('lax');
    expect(prodOptions.sameSite).toBe('strict');
  });
});

describe('Cookies - setAuthCookies / clearAuthCookies', () => {
  let mockRes;

  beforeEach(() => {
    mockRes = {
      cookies: {},
      cookie: function(name, value, options) {
        this.cookies[name] = { value, options };
      },
      clearCookie: function(name, options) {
        this.cookies[name] = { value: '', options, cleared: true };
      },
    };
  });

  test('setAuthCookies sets both tokens with correct options (dev)', () => {
    setAuthCookies(mockRes, 'access123', 'refresh456', false);
    expect(mockRes.cookies.access_token).toBeDefined();
    expect(mockRes.cookies.refresh_token).toBeDefined();
    expect(mockRes.cookies.access_token.options.httpOnly).toBe(true);
    expect(mockRes.cookies.access_token.options.secure).toBe(false);
    expect(mockRes.cookies.access_token.options.sameSite).toBe('lax');
    expect(mockRes.cookies.access_token.options.maxAge).toBe(15 * 60 * 1000);
    expect(mockRes.cookies.refresh_token.options.maxAge).toBe(7 * 24 * 60 * 60 * 1000);
  });

  test('setAuthCookies sets both tokens with correct options (prod)', () => {
    setAuthCookies(mockRes, 'access123', 'refresh456', true);
    expect(mockRes.cookies.access_token.options.secure).toBe(true);
    expect(mockRes.cookies.access_token.options.sameSite).toBe('strict');
    expect(mockRes.cookies.refresh_token.options.secure).toBe(true);
    expect(mockRes.cookies.refresh_token.options.sameSite).toBe('strict');
  });

  test('clearAuthCookies uses matching attributes', () => {
    clearAuthCookies(mockRes, false);
    expect(mockRes.cookies.access_token.cleared).toBe(true);
    expect(mockRes.cookies.refresh_token.cleared).toBe(true);
    expect(mockRes.cookies.access_token.options.httpOnly).toBe(true);
    expect(mockRes.cookies.access_token.options.secure).toBe(false);
    expect(mockRes.cookies.access_token.options.sameSite).toBe('lax');
  });

  test('clearAuthCookies prod uses matching attributes', () => {
    clearAuthCookies(mockRes, true);
    expect(mockRes.cookies.access_token.options.secure).toBe(true);
    expect(mockRes.cookies.access_token.options.sameSite).toBe('strict');
  });
});

describe('Cookies - CSRF cookie', () => {
  let mockRes;

  beforeEach(() => {
    mockRes = {
      cookies: {},
      cookie: function(name, value, options) {
        this.cookies[name] = { value, options };
      },
      clearCookie: function(name, options) {
        this.cookies[name] = { value: '', options, cleared: true };
      },
    };
  });

  test('CSRF cookie has httpOnly=false in both dev and prod', () => {
    setCsrfCookie(mockRes, 'token123', false);
    expect(mockRes.cookies.csrf_token.options.httpOnly).toBe(false);
    expect(mockRes.cookies.csrf_token.options.secure).toBe(false);
    expect(mockRes.cookies.csrf_token.options.sameSite).toBe('lax');

    setCsrfCookie(mockRes, 'token123', true);
    expect(mockRes.cookies.csrf_token.options.httpOnly).toBe(false);
    expect(mockRes.cookies.csrf_token.options.secure).toBe(true);
    expect(mockRes.cookies.csrf_token.options.sameSite).toBe('strict');
  });

  test('clearCsrfCookie uses matching attributes', () => {
    clearCsrfCookie(mockRes, false);
    expect(mockRes.cookies.csrf_token.cleared).toBe(true);
    expect(mockRes.cookies.csrf_token.options.httpOnly).toBe(false);
    expect(mockRes.cookies.csrf_token.options.secure).toBe(false);
    expect(mockRes.cookies.csrf_token.options.sameSite).toBe('lax');
  });
});

describe('Cookies - getCsrfToken', () => {
  test('extracts CSRF token from request cookies', () => {
    const req = { cookies: { csrf_token: 'abc123' } };
    expect(getCsrfToken(req)).toBe('abc123');
  });

  test('returns undefined when CSRF token not present', () => {
    const req = { cookies: {} };
    expect(getCsrfToken(req)).toBeUndefined();
  });

  test('handles missing cookies object', () => {
    const req = {};
    expect(getCsrfToken(req)).toBeUndefined();
  });
});

describe('isProductionEnv', () => {
  test('returns true when NODE_ENV=production', () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    expect(isProductionEnv()).toBe(true);
    process.env.NODE_ENV = original;
  });

  test('returns false when NODE_ENV=development', () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    expect(isProductionEnv()).toBe(false);
    process.env.NODE_ENV = original;
  });
});