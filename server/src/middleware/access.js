import Project from '../models/Project.js';
import Endpoint from '../models/Endpoint.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Loads a project by :id and checks that the logged-in user owns it.
export const loadOwnedProject = asyncHandler(async (req, res, next) => {
  const project = await Project.findById(req.params.id);

  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  if (!project.owner.equals(req.user.id)) {
    return res.status(403).json({ error: 'You do not own this project' });
  }

  req.project = project;
  next();
});

// Loads an endpoint by :id and checks that the user owns its project.
export const loadOwnedEndpoint = asyncHandler(async (req, res, next) => {
  const endpoint = await Endpoint.findById(req.params.id);

  if (!endpoint) {
    return res.status(404).json({ error: 'Endpoint not found' });
  }

  const project = await Project.findById(endpoint.project);

  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  if (!project.owner.equals(req.user.id)) {
    return res.status(403).json({ error: 'You do not own this endpoint' });
  }

  req.endpoint = endpoint;
  req.project = project;
  next();
});
