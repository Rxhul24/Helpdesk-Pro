const express = require('express');
const router = express.Router();

const {
  registerOrganizationSchema,
  loginSchema,
  changePasswordSchema,
  refreshSchema,
  csrfSchema,
} = require('../validators/auth');

const {
  requireAuth,
} = require('../middleware/auth');
const { requireCsrf } = require('../middleware/csrf');

const { validate } = require('../middleware/validate');

const {
  authRateLimit,
  loginRateLimit,
  registerRateLimit,
  passwordChangeRateLimit,
} = require('../middleware/rateLimit');

const {
  register,
  login,
  logout,
  refresh,
  me,
  changePassword,
  revokeSession,
  getCsrfToken,
} = require('../controllers/auth');

router.post(
  '/register',
  registerRateLimit,
  validate(registerOrganizationSchema),
  requireCsrf,
  register
);

router.post(
  '/login',
  loginRateLimit,
  validate(loginSchema),
  requireCsrf,
  login
);

router.post(
  '/logout',
  requireAuth,
  requireCsrf,
  logout
);

router.post(
  '/refresh',
  validate(refreshSchema),
  requireCsrf,
  refresh
);

router.get(
  '/me',
  requireAuth,
  me
);

router.post(
  '/change-password',
  requireAuth,
  passwordChangeRateLimit,
  validate(changePasswordSchema),
  requireCsrf,
  changePassword
);

router.delete(
  '/sessions/:sessionId',
  requireAuth,
  requireCsrf,
  revokeSession
);

router.get(
  '/csrf',
  getCsrfToken
);

module.exports = router;