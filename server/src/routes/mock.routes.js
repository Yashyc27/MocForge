import { Router } from 'express';
import { handleMockRequest } from '../controllers/mock.controller.js';

const router = Router();

// Public routes. No login: the publicKey in the URL is the only key.
router.all('/:publicKey', handleMockRequest);
router.all('/:publicKey/*', handleMockRequest);

export default router;
