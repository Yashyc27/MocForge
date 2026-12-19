import { Router } from 'express';
import { handleMockRequest } from '../controllers/mock.controller.js';
import { mockRateLimit } from '../middleware/rateLimits.js';

const router = Router();

// Public routes. No login: the publicKey in the URL is the only key.
router.use(mockRateLimit);
router.all('/:publicKey', handleMockRequest);
router.all('/:publicKey/*', handleMockRequest);

export default router;
