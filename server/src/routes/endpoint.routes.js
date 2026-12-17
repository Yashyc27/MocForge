import { Router } from 'express';
import { updateEndpoint, deleteEndpoint } from '../controllers/endpoint.controller.js';
import { endpointUpdateValidators } from '../validators/endpoint.js';
import { requireAuth } from '../middleware/auth.js';
import { loadOwnedEndpoint } from '../middleware/access.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth);

router.patch('/:id', loadOwnedEndpoint, endpointUpdateValidators, validate, updateEndpoint);
router.delete('/:id', loadOwnedEndpoint, deleteEndpoint);

export default router;
