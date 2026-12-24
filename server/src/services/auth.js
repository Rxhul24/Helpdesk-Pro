const mongoose = require('mongoose');
const { Organization, User, Session } = require('../../models');
const { hashPassword, verifyPassword } = require('../utils/password');
const { createSession, revokeSession, revokeAllUserSessions } = require('./session');
const { ValidationError, ConflictError } = require('../../utils/errors');

async function registerOrganizationAndAdmin(data) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const existingOrg = await Organization.findOne({
      $or: [
        { slug: data.organizationSlug },
        { domain: data.organizationSlug },
      ],
    }).session(session);

    if (existingOrg) {
      throw new ConflictError('Organization slug already exists');
    }

    const existingUser = await User.findOne({ email: data.adminEmail }).session(session);
    if (existingUser) {
      throw new ConflictError('Email already registered');
    }

    const organization = await Organization.create([{
      name: data.organizationName,
      slug: data.organizationSlug,
      status: 'active',
      settings: {
        allowCustomerRegistration: false,
        defaultTicketPriority: 'medium',
        slaEnabled: false,
        timezone: 'UTC',
      },
      metadata: {
        createdBy: null,
      },
    }], { session });

    const org = organization[0];

    const passwordHash = await hashPassword(data.adminPassword);

    const user = await User.create([{
      organization: org._id,
      email: data.adminEmail,
      passwordHash,
      firstName: data.adminFirstName,
      lastName: data.adminLastName,
      role: 'organization_admin',
      status: 'active',
      emailVerified: true,
      emailVerifiedAt: new Date(),
      metadata: {
        createdBy: null,
      },
    }], { session });

    const admin = user[0];

    org.metadata.createdBy = admin._id;
    await org.save({ session });

    await session.commitTransaction();
    session.endSession();

    return { organization: org, admin };
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
}

async function authenticateUser(email, password, req) {
  const user = await User.findOne({ email }).select('+passwordHash').populate('organization');

  if (!user) {
    throw new ValidationError('Invalid credentials');
  }

  if (user.status !== 'active') {
    throw new ValidationError('Account is not active');
  }

  if (!user.organization || user.organization.status !== 'active') {
    throw new ValidationError('Organization is not active');
  }

  const isValid = await verifyPassword(password, user.passwordHash);

  if (!isValid) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= 10) {
      user.lockedUntil = new Date(Date.now() + 30 * 60 * 1000);
    }
    await user.save();
    throw new ValidationError('Invalid credentials');
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new ValidationError('Account temporarily locked due to failed attempts');
  }

  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.lastLoginAt = new Date();
  user.lastLoginIp = req.ip || req.connection?.remoteAddress || '';
  await user.save();

  const { session, accessToken, refreshToken } = await createSession(user, user.organization, req);

  return {
    user,
    organization: user.organization,
    accessToken,
    refreshToken,
    sessionId: session._id.toString(),
  };
}

async function logoutUser(sessionId, req) {
  if (sessionId) {
    await revokeSession(sessionId, 'logout');
  }
}

async function refreshAccessToken(refreshToken, req) {
  const { verifyRefreshToken, decodeToken } = require('../utils/jwt');
  const { detectReuseAndRevoke, rotateRefreshToken, generateRefreshTokenHash } = require('./session');
  const { config } = require('../../config/env');

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (error) {
    throw new ValidationError('Invalid refresh token');
  }

  const { sessionId, userId, familyId, jti } = decoded;

  const sessionDoc = await Session.findById(sessionId).populate('user').populate('organization');

  if (!sessionDoc) {
    throw new ValidationError('Session not found');
  }

  if (sessionDoc.revokedAt) {
    throw new ValidationError('Session has been revoked');
  }

  if (sessionDoc.expiresAt <= new Date()) {
    await sessionDoc.revoke('expired');
    throw new ValidationError('Session expired');
  }

  const reuseCheck = await detectReuseAndRevoke(refreshToken, familyId, userId, sessionDoc.organization._id.toString(), req);

  if (!reuseCheck.valid) {
    if (reuseCheck.reason === 'REUSE_DETECTED') {
      throw new ValidationError('Token reuse detected - all sessions revoked');
    }
    throw new ValidationError('Invalid refresh token');
  }

  const { session: newSession, accessToken, refreshToken: newRefreshToken } = await rotateRefreshToken(sessionDoc, req);

  return {
    accessToken,
    refreshToken: newRefreshToken,
    sessionId: newSession._id.toString(),
  };
}

async function getCurrentUser(userId, organizationId) {
  const user = await User.findOne({ _id: userId, organization: organizationId })
    .populate('organization')
    .select('-passwordHash');

  if (!user) {
    return null;
  }

  return user;
}

async function changePassword(userId, organizationId, currentPassword, newPassword) {
  const user = await User.findOne({ _id: userId, organization: organizationId }).select('+passwordHash');

  if (!user) {
    throw new ValidationError('User not found');
  }

  const isValid = await verifyPassword(currentPassword, user.passwordHash);

  if (!isValid) {
    throw new ValidationError('Current password is incorrect');
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  await user.save();

  await revokeAllUserSessions(userId, organizationId, 'password_change');

  return { success: true };
}

async function revokeSessionById(sessionId, userId, organizationId, reason = 'logout') {
  const sessionDoc = await Session.findOne({
    _id: sessionId,
    user: userId,
    organization: organizationId,
    revokedAt: null,
  });

  if (!sessionDoc) {
    throw new ValidationError('Session not found');
  }

  await sessionDoc.revoke(reason);

  return { success: true };
}

module.exports = {
  registerOrganizationAndAdmin,
  authenticateUser,
  logoutUser,
  refreshAccessToken,
  getCurrentUser,
  changePassword,
  revokeSessionById,
};