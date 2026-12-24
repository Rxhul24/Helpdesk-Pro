const { verifyAccessToken } = require('../utils/jwt');
const { User, Session } = require('../../models');
const { UnauthorizedError, ForbiddenError } = require('../../utils/errors');
const { config } = require('../../config/env');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.access_token;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : cookieToken;

    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new UnauthorizedError('Access token expired');
      }
      throw new UnauthorizedError('Invalid access token');
    }

    const { userId, organizationId, role, sessionId } = decoded;

    const user = await User.findOne({ _id: userId, organization: organizationId })
      .populate('organization')
      .select('-passwordHash');

    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    if (user.status !== 'active') {
      throw new UnauthorizedError('Account is not active');
    }

    if (!user.organization || user.organization.status !== 'active') {
      throw new UnauthorizedError('Organization is not active');
    }

    const session = await Session.findOne({
      _id: sessionId,
      user: userId,
      organization: organizationId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      throw new UnauthorizedError('Session not found or expired');
    }

    req.user = user;
    req.organization = user.organization;
    req.session = session;
    req.accessTokenPayload = decoded;

    next();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return res.status(401).json({
        success: false,
        error: error.message,
      });
    }
    next(error);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Insufficient permissions',
      });
    }

    next();
  };
}

function requireOrganizationAccess(req, res, next) {
  if (!req.user || !req.organization) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
  }

  if (req.user.organization.toString() !== req.organization._id.toString()) {
    return res.status(403).json({
      success: false,
      error: 'Access denied to this organization',
    });
  }

  next();
}

function requireOrganizationAdmin(req, res, next) {
  if (!req.user || !req.user.isOrganizationAdmin()) {
    return res.status(403).json({
      success: false,
      error: 'Organization admin access required',
    });
  }
  next();
}

function requireManagerOrAdmin(req, res, next) {
  if (!req.user || !req.user.hasRole('organization_admin', 'manager')) {
    return res.status(403).json({
      success: false,
      error: 'Manager or admin access required',
    });
  }
  next();
}

function requireAgentOrAbove(req, res, next) {
  if (!req.user || !req.user.hasRole('organization_admin', 'manager', 'agent')) {
    return res.status(403).json({
      success: false,
      error: 'Agent access or higher required',
    });
  }
  next();
}

module.exports = {
  requireAuth,
  requireRole,
  requireOrganizationAccess,
  requireOrganizationAdmin,
  requireManagerOrAdmin,
  requireAgentOrAbove,
};