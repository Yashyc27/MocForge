import jwt from 'jsonwebtoken';

export const JWT_SECRET = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be set to a value of at least 32 bytes');
  }
  return secret;
};

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET());
    req.user = { id: payload.id };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}
