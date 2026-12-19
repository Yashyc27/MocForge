import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.routes.js';
import projectRoutes from './routes/project.routes.js';
import endpointRoutes from './routes/endpoint.routes.js';
import mockRoutes from './routes/mock.routes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();

const trustProxy = process.env.TRUST_PROXY;
if (trustProxy) {
  const hopCount = Number(trustProxy);
  app.set(
    'trust proxy',
    Number.isSafeInteger(hopCount) && hopCount >= 0 ? hopCount : trustProxy
  );
}

const allowedOrigins = (process.env.CLIENT_ORIGIN ||
  (process.env.NODE_ENV === 'production' ? '' : 'http://127.0.0.1:5173'))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.includes(origin));
    },
  })
);
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? 'ok' : 'unavailable',
    database: databaseReady ? 'connected' : 'disconnected',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/endpoints', endpointRoutes);
app.use('/mock', mockRoutes);

// After `npm run build`, serve the React app from the same server as the API.
// Unknown /api and /mock routes still get a JSON 404 from notFound below.
const clientIndex = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../client/dist/index.html'
);
if (fs.existsSync(clientIndex)) {
  app.use(express.static(path.dirname(clientIndex)));
  app.get(/^\/(?!api(?:\/|$)|mock(?:\/|$)).*/, (_req, res) => {
    res.sendFile(clientIndex);
  });
}

app.use(notFound);
app.use(errorHandler);

export default app;
