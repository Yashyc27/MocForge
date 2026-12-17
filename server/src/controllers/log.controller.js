import RequestLog from '../models/RequestLog.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// GET /api/projects/:id/logs - last 50 requests, newest first
export const listLogs = asyncHandler(async (req, res) => {
  const logs = await RequestLog.find({ project: req.project._id })
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ logs });
});

// DELETE /api/projects/:id/logs - clear all logs of the project
export const clearLogs = asyncHandler(async (req, res) => {
  await RequestLog.deleteMany({ project: req.project._id });
  res.json({ message: 'Logs cleared' });
});
