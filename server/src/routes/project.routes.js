import { Router } from 'express';
import { body } from 'express-validator';
import {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
} from '../controllers/project.controller.js';
import {
  listEndpoints,
  createEndpoint,
} from '../controllers/endpoint.controller.js';
import { listLogs, clearLogs } from '../controllers/log.controller.js';
import { endpointCreateValidators } from '../validators/endpoint.js';
import { requireAuth } from '../middleware/auth.js';
import { loadOwnedProject } from '../middleware/access.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const projectCreateValidators = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Project name must be 2 to 80 characters'),
  body('description')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must be at most 500 characters'),
];

const projectUpdateValidators = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Project name must be 2 to 80 characters'),
  body('description')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must be at most 500 characters'),
];

router.get('/', listProjects);
router.post('/', projectCreateValidators, validate, createProject);
router.get('/:id', loadOwnedProject, getProject);
router.patch('/:id', loadOwnedProject, projectUpdateValidators, validate, updateProject);
router.delete('/:id', loadOwnedProject, deleteProject);

router.get('/:id/endpoints', loadOwnedProject, listEndpoints);
router.post(
  '/:id/endpoints',
  loadOwnedProject,
  endpointCreateValidators,
  validate,
  createEndpoint
);

router.get('/:id/logs', loadOwnedProject, listLogs);
router.delete('/:id/logs', loadOwnedProject, clearLogs);

export default router;
