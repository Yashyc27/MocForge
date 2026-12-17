import Project from '../models/Project.js';
import Endpoint from '../models/Endpoint.js';
import RequestLog from '../models/RequestLog.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { normalizePath } from '../utils/path.js';

// ANY /mock/:publicKey and /mock/:publicKey/* - public mock handler
export const handleMockRequest = asyncHandler(async (req, res) => {
  const started = Date.now();

  const project = await Project.findOne({ publicKey: req.params.publicKey });
  if (!project) {
    return res.status(404).json({ error: 'Mock project not found' });
  }

  const method = req.method.toUpperCase();
  const path = normalizePath('/' + (req.params[0] || ''));

  const endpoint = await Endpoint.findOne({ project: project._id, method, path });
  const statusCode = endpoint ? endpoint.statusCode : 404;
  const body = endpoint
    ? endpoint.responseBody
    : { error: `No mock endpoint for ${method} ${path}` };

  await RequestLog.create({
    project: project._id,
    endpoint: endpoint?._id || null,
    method,
    path,
    statusCode,
    durationMs: Date.now() - started,
  });

  return res.status(statusCode).json(body);
});
