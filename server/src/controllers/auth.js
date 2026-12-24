const {
  registerOrganizationAndAdmin,
  authenticateUser,
  logoutUser,
  refreshAccessToken,
  getCurrentUser,
  changePassword: changePasswordService,
  revokeSessionById,
} = require('../services/auth');
const { setAuthCookies, clearAuthCookies, setCsrfCookie } = require('../../utils/cookies');
const { createSignedCsrfToken } = require('../utils/csrf');
const { config } = require('../../config/env');

const isProduction = config.nodeEnv === 'production';

async function register(req, res, next) {
  try {
    const { organization, admin } = await registerOrganizationAndAdmin(req.body);

    const { createSession } = require('../services/session');
    const { session, accessToken, refreshToken } = await createSession(admin, organization, req);

    setAuthCookies(res, accessToken, refreshToken, isProduction);
    const csrfToken = createSignedCsrfToken();
    setCsrfCookie(res, csrfToken, isProduction);

    res.status(201).json({
      success: true,
      message: 'Organization and admin account created successfully',
      data: {
        user: {
          id: admin._id.toString(),
          email: admin.email,
          firstName: admin.firstName,
          lastName: admin.lastName,
          role: admin.role,
        },
        organization: {
          id: organization._id.toString(),
          name: organization.name,
          slug: organization.slug,
        },
        sessionId: session._id.toString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const { user, organization, accessToken, refreshToken, sessionId } = await authenticateUser(
      req.body.email,
      req.body.password,
      req
    );

    setAuthCookies(res, accessToken, refreshToken, isProduction);
    const csrfToken = createSignedCsrfToken();
    setCsrfCookie(res, csrfToken, isProduction);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        },
        organization: {
          id: organization._id.toString(),
          name: organization.name,
          slug: organization.slug,
        },
        sessionId,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function logout(req, res, next) {
  try {
    const sessionId = req.session?._id?.toString();
    await logoutUser(sessionId, req);

    clearAuthCookies(res, isProduction);
    const { clearCsrfCookie } = require('../../utils/cookies');
    clearCsrfCookie(res, isProduction);

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
}

async function refresh(req, res, next) {
  try {
    const refreshToken = req.cookies?.refresh_token;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        error: 'Refresh token required',
      });
    }

    const { accessToken, refreshToken: newRefreshToken, sessionId } = await refreshAccessToken(refreshToken, req);

    setAuthCookies(res, accessToken, newRefreshToken, isProduction);
    const csrfToken = createSignedCsrfToken();
    setCsrfCookie(res, csrfToken, isProduction);

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: { sessionId },
    });
  } catch (error) {
    if (error.message.includes('reuse detected') || error.message.includes('revoked')) {
      clearAuthCookies(res, isProduction);
      const { clearCsrfCookie } = require('../../utils/cookies');
      clearCsrfCookie(res, isProduction);
    }
    next(error);
  }
}

async function me(req, res, next) {
  try {
    const user = req.user;
    const organization = req.organization;

    res.json({
      success: true,
      data: {
        user: {
          id: user._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: user.fullName,
          role: user.role,
          status: user.status,
          emailVerified: user.emailVerified,
          lastLoginAt: user.lastLoginAt,
          avatarUrl: user.avatarUrl,
          timezone: user.timezone,
          locale: user.locale,
        },
        organization: {
          id: organization._id.toString(),
          name: organization.name,
          slug: organization.slug,
          status: organization.status,
          settings: organization.settings,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;

    await changePasswordService(req.user._id, req.organization._id, currentPassword, newPassword);

    clearAuthCookies(res, isProduction);
    const { clearCsrfCookie } = require('../../utils/cookies');
    clearCsrfCookie(res, isProduction);

    res.json({
      success: true,
      message: 'Password changed successfully. Please log in again.',
    });
  } catch (error) {
    next(error);
  }
}

async function revokeSession(req, res, next) {
  try {
    const { sessionId } = req.params;

    await revokeSessionById(sessionId, req.user._id, req.organization._id, 'admin_revoke');

    res.json({
      success: true,
      message: 'Session revoked successfully',
    });
  } catch (error) {
    next(error);
  }
}

async function getCsrfToken(req, res, next) {
  try {
    const token = createSignedCsrfToken();
    setCsrfCookie(res, token, isProduction);
    res.json({ success: true, csrfToken: token });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  logout,
  refresh,
  me,
  changePassword,
  revokeSession,
  getCsrfToken,
};