import rateLimit from 'express-rate-limit';

function positiveIntegerEnv(name, defaultValue) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return defaultValue;

  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

function createRateLimit(prefix, defaultWindowMs, defaultMax) {
  return rateLimit({
    windowMs: positiveIntegerEnv(`${prefix}_WINDOW_MS`, defaultWindowMs),
    limit: positiveIntegerEnv(`${prefix}_MAX`, defaultMax),
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: 'Too many requests. Please try again later.' });
    },
  });
}

export const authRateLimit = createRateLimit('AUTH_RATE_LIMIT', 15 * 60 * 1000, 10);
export const mockRateLimit = createRateLimit('MOCK_RATE_LIMIT', 60 * 1000, 120);
