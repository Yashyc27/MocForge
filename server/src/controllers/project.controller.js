import Project from '../models/Project.js';
import Endpoint from '../models/Endpoint.js';
import RequestLog from '../models/RequestLog.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// GET /api/projects - projects owned by the user, with endpoint counts
export const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ owner: req.user.id }).sort({ createdAt: -1 });

  const ids = projects.map((p) => p._id);
  const rows = await Endpoint.aggregate([
    { $match: { project: { $in: ids } } },
    { $group: { _id: '$project', count: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(rows.map((row) => [row._id.toString(), row.count]));

  const result = projects.map((p) => ({
    ...p.toObject(),
    endpointCount: counts[p._id.toString()] || 0,
  }));

  res.json({ projects: result });
});

// POST /api/projects
export const createProject = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  const duplicate = await Project.findOne({ owner: req.user.id, name });
  if (duplicate) {
    return res.status(409).json({ error: 'You already have a project with this name' });
  }

  const project = await Project.create({
    name,
    description: description || '',
    owner: req.user.id,
  });

  return res.status(201).json({ project });
});

// GET /api/projects/:id
export const getProject = asyncHandler(async (req, res) => {
  const endpointCount = await Endpoint.countDocuments({ project: req.project._id });
  res.json({ project: { ...req.project.toObject(), endpointCount } });
});

// PATCH /api/projects/:id
export const updateProject = asyncHandler(async (req, res) => {
  const project = req.project;

  if (req.body.name === undefined && req.body.description === undefined) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  if (req.body.name !== undefined && req.body.name !== project.name) {
    const duplicate = await Project.findOne({
      owner: req.user.id,
      name: req.body.name,
      _id: { $ne: project._id },
    });
    if (duplicate) {
      return res.status(409).json({ error: 'You already have a project with this name' });
    }
    project.name = req.body.name;
  }

  if (req.body.description !== undefined) project.description = req.body.description;

  await project.save();
  res.json({ project });
});

// DELETE /api/projects/:id - removes endpoints and logs too
export const deleteProject = asyncHandler(async (req, res) => {
  await Endpoint.deleteMany({ project: req.project._id });
  await RequestLog.deleteMany({ project: req.project._id });
  await req.project.deleteOne();
  res.json({ message: 'Project deleted' });
});
