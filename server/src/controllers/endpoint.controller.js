import Endpoint from '../models/Endpoint.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { normalizePath } from '../utils/path.js';

// GET /api/projects/:id/endpoints
export const listEndpoints = asyncHandler(async (req, res) => {
  const endpoints = await Endpoint.find({ project: req.project._id }).sort({ createdAt: 1 });
  res.json({ endpoints });
});

// POST /api/projects/:id/endpoints
export const createEndpoint = asyncHandler(async (req, res) => {
  const { method, path, statusCode, responseBody } = req.body;
  const normalized = normalizePath(path);

  const duplicate = await Endpoint.findOne({
    project: req.project._id,
    method,
    path: normalized,
  });
  if (duplicate) {
    return res
      .status(409)
      .json({ error: `${method} ${normalized} already exists in this project` });
  }

  const endpoint = await Endpoint.create({
    project: req.project._id,
    method,
    path: normalized,
    statusCode: statusCode ?? 200,
    responseBody: responseBody === undefined ? {} : responseBody,
  });

  return res.status(201).json({ endpoint });
});

// PATCH /api/endpoints/:id
export const updateEndpoint = asyncHandler(async (req, res) => {
  const endpoint = req.endpoint;
  const { method, path, statusCode, responseBody } = req.body;

  if (
    method === undefined &&
    path === undefined &&
    statusCode === undefined &&
    responseBody === undefined
  ) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  const nextMethod = method ?? endpoint.method;
  const nextPath = path !== undefined ? normalizePath(path) : endpoint.path;

  if (nextMethod !== endpoint.method || nextPath !== endpoint.path) {
    const duplicate = await Endpoint.findOne({
      project: endpoint.project,
      method: nextMethod,
      path: nextPath,
      _id: { $ne: endpoint._id },
    });
    if (duplicate) {
      return res
        .status(409)
        .json({ error: `${nextMethod} ${nextPath} already exists in this project` });
    }
  }

  endpoint.method = nextMethod;
  endpoint.path = nextPath;
  if (statusCode !== undefined) endpoint.statusCode = statusCode;
  if (responseBody !== undefined) endpoint.responseBody = responseBody;

  await endpoint.save();
  res.json({ endpoint });
});

// DELETE /api/endpoints/:id
export const deleteEndpoint = asyncHandler(async (req, res) => {
  await req.endpoint.deleteOne();
  res.json({ message: 'Endpoint deleted' });
});
