import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import { JWT_SECRET } from './middleware/auth.js';

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '127.0.0.1';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mockforge';

// Without a real secret, anyone could sign a valid login token.
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('JWT_SECRET must be set in production');
  process.exit(1);
}

async function start() {
  try {
    JWT_SECRET();

    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');
    app.listen(Number(PORT), HOST, () => {
      console.log(`API listening on http://${HOST}:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
