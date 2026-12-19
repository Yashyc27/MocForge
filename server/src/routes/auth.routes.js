import { Router } from 'express';
import { body } from 'express-validator';
import { register, login, me } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authRateLimit } from '../middleware/rateLimits.js';

const router = Router();

router.post(
  '/register',
  authRateLimit,
  [
    body('name')
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage('Name must be 2 to 50 characters'),
    body('email')
      .trim()
      .isEmail()
      .withMessage('A valid email is required')
      .normalizeEmail(),
    body('password')
      .isString()
      .withMessage('Password is required')
      .isLength({ min: 6, max: 72 })
      .withMessage('Password must be 6 to 72 characters'),
  ],
  validate,
  register
);

router.post(
  '/login',
  authRateLimit,
  [
    body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  validate,
  login
);

router.get('/me', requireAuth, me);

export default router;
