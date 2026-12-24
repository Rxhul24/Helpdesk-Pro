const crypto = require('crypto');
const { Session } = require('../../models');
const { hashPassword, verifyPassword } = require('../utils/password');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken, decodeToken } = require('../utils/jwt');
const { config } = require('../../config/env');

const REFRESH_TOKEN_TTL_DAYS = 7;

function generateRefreshTokenHash(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateTokenFamily() {
  return crypto.randomUUID();
}

function generateJti() {
  return crypto.randomUUID();
}

async function createSession(user, organization, req, familyId = null) {
  const refreshToken = generateRefreshToken({
    sessionId: '', // Will be filled after session creation
    userId: user._id.toString(),
    familyId: familyId || generateTokenFamily(),
    jti: generateJti(),
  });

  const decoded = decodeToken(refreshToken);
  const jti = decoded.payload.jti;
  const family = decoded.payload.familyId;

  const refreshTokenHash = generateRefreshTokenHash(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  const session = await Session.create({
    user: user._id,
    organization: organization._id,
    refreshTokenHash,
    refreshTokenFamily: family,
    jti,
    userAgent: req.get('user-agent') || '',
    ip: req.ip || req.connection?.remoteAddress || '',
    expiresAt,
    lastRotatedAt: new Date(),
  });

  const accessToken = generateAccessToken({
    userId: user._id.toString(),
    organizationId: organization._id.toString(),
    role: user.role,
    sessionId: session._id.toString(),
  });

  return {
    session,
    accessToken,
    refreshToken,
    refreshTokenHash,
    family,
    jti,
  };
}

async function rotateRefreshToken(session, req, reason = 'rotation') {
  const familyId = session.refreshTokenFamily;
  const currentHash = session.refreshTokenHash;
  const newJti = generateJti();

  const refreshToken = generateRefreshToken({
    sessionId: session._id.toString(),
    userId: session.user.toString(),
    familyId,
    jti: newJti,
  });

  const decoded = decodeToken(refreshToken);
  const newRefreshTokenHash = generateRefreshTokenHash(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  // Atomic rotation: only succeeds if the session still has the current hash and family
  const result = await Session.findOneAndUpdate(
    {
      _id: session._id,
      refreshTokenHash: currentHash,
      refreshTokenFamily: familyId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        refreshTokenHash: newRefreshTokenHash,
        jti: newJti,
        lastRotatedAt: new Date(),
        expiresAt,
        userAgent: req.get('user-agent') || session.userAgent,
        ip: req.ip || req.connection?.remoteAddress || session.ip,
      },
    },
    { new: true }
  ).populate('user').populate('organization');

  if (!result) {
    throw new Error('ROTATION_FAILED: Session was concurrently modified or revoked');
  }

  const accessToken = generateAccessToken({
    userId: result.user.toString(),
    organizationId: result.organization.toString(),
    role: result.user?.role || 'customer',
    sessionId: result._id.toString(),
  });

  return {
    session: result,
    accessToken,
    refreshToken,
    refreshTokenHash: newRefreshTokenHash,
    family: familyId,
    jti: newJti,
  };
}

async function detectReuseAndRevoke(providedToken, familyId, userId, organizationId, req) {
  const providedHash = generateRefreshTokenHash(providedToken);

  // Step 1: Check if the provided token matches the current session hash (legitimate rotation)
  const currentSession = await Session.findOne({
    refreshTokenHash: providedHash,
    refreshTokenFamily: familyId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).populate('user').populate('organization');

  if (currentSession) {
    if (currentSession.user._id.toString() !== userId.toString()) {
      return { valid: false, reason: 'USER_MISMATCH' };
    }
    if (currentSession.organization._id.toString() !== organizationId.toString()) {
      return { valid: false, reason: 'ORGANIZATION_MISMATCH' };
    }
    return { valid: true, session: currentSession };
  }

  // Step 2: Token hash doesn't match current session. Check if any active session
  // exists with the same family — this indicates token reuse (old token presented
  // after rotation replaced the hash).
  const reusedSession = await Session.findOne({
    refreshTokenFamily: familyId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).populate('user').populate('organization');

  if (reusedSession) {
    // Revoke the entire family due to token reuse
    await Session.updateMany(
      { refreshTokenFamily: familyId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'reuse_detected' } }
    );
    return { valid: false, reason: 'REUSE_DETECTED', revokedFamily: familyId };
  }

  // Step 3: No active session with this family at all
  return { valid: false, reason: 'SESSION_NOT_FOUND' };
}

async function revokeSession(sessionId, reason = 'logout') {
  const session = await Session.findById(sessionId);
  if (session) {
    await session.revoke(reason);
  }
  return session;
}

async function revokeAllUserSessions(userId, organizationId, reason = 'security') {
  return Session.revokeAllUserSessions(userId, organizationId, reason);
}

async function findSessionByRefreshToken(refreshToken) {
  const hash = generateRefreshTokenHash(refreshToken);
  return Session.findByRefreshTokenHash(hash, null);
}

module.exports = {
  createSession,
  rotateRefreshToken,
  detectReuseAndRevoke,
  revokeSession,
  revokeAllUserSessions,
  findSessionByRefreshToken,
  generateRefreshTokenHash,
  generateTokenFamily,
  generateJti,
  REFRESH_TOKEN_TTL_DAYS,
};