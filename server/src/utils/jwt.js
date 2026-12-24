const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { config } = require('../../config/env');

const ACCESS_TOKEN_TTL = config.jwt.accessExpiresIn;
const REFRESH_TOKEN_TTL = config.jwt.refreshExpiresIn;

function generateAccessToken(payload) {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: ACCESS_TOKEN_TTL,
    issuer: 'helpdesk-pro',
    audience: 'helpdesk-pro-client',
  });
}

function generateRefreshToken(payload) {
  return jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: REFRESH_TOKEN_TTL,
    issuer: 'helpdesk-pro',
    audience: 'helpdesk-pro-client',
    jwtid: crypto.randomUUID(),
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, config.jwt.secret, {
    issuer: 'helpdesk-pro',
    audience: 'helpdesk-pro-client',
  });
}

function verifyRefreshToken(token) {
  return jwt.verify(token, config.jwt.refreshSecret, {
    issuer: 'helpdesk-pro',
    audience: 'helpdesk-pro-client',
  });
}

function decodeToken(token) {
  return jwt.decode(token, { complete: true });
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
  ACCESS_TOKEN_TTL,
  REFRESH_TOKEN_TTL,
};