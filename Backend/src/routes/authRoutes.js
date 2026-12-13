const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/authMiddleware');
const { csrfGuard } = require('../middleware/csrfMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const { loginRateLimiter } = require('../middleware/rateLimitMiddleware');
const {
  bootstrapAdminSchema,
  loginSchema,
  changePasswordSchema,
} = require('../validators/authValidator');

const router = express.Router();

router.post(
  '/bootstrap-admin',
  loginRateLimiter,
  validateBody(bootstrapAdminSchema),
  authController.bootstrapAdmin
);
router.post('/login', loginRateLimiter, validateBody(loginSchema), authController.login);
router.post('/refresh', csrfGuard, authController.refresh);
router.post('/logout', csrfGuard, authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.patch(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  authController.changePassword
);

module.exports = router;
