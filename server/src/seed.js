import 'dotenv/config';
import mongoose from 'mongoose';
import User from './models/User.js';
import Project from './models/Project.js';
import Endpoint from './models/Endpoint.js';
import RequestLog from './models/RequestLog.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mockforge';

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to', MONGO_URI);

  // The seed script resets the app data. Do not run it on a database with real data.
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Endpoint.deleteMany({}),
    RequestLog.deleteMany({}),
  ]);

  const user = await User.create({
    name: 'Yash Chaudhary',
    email: 'demo@mockforge.dev',
    password: 'password123',
  });

  // Fixed public key so the demo URL in the README stays the same.
  const project = await Project.create({
    name: 'Demo Shop API',
    description: 'Fake endpoints for a small online shop frontend.',
    owner: user._id,
    publicKey: 'demokey123456789',
  });

  await Endpoint.create([
    {
      project: project._id,
      method: 'GET',
      path: '/users',
      statusCode: 200,
      responseBody: [
        { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' },
        { id: 2, name: 'Grace Hopper', email: 'grace@example.com' },
      ],
    },
    {
      project: project._id,
      method: 'GET',
      path: '/products',
      statusCode: 200,
      responseBody: [
        { id: 101, name: 'Mechanical Keyboard', price: 89.5, inStock: true },
        { id: 102, name: 'Laptop Stand', price: 34.0, inStock: false },
      ],
    },
    {
      project: project._id,
      method: 'POST',
      path: '/orders',
      statusCode: 201,
      responseBody: { id: 9001, status: 'created', total: 123.5 },
    },
    {
      project: project._id,
      method: 'GET',
      path: '/health',
      statusCode: 200,
      responseBody: { status: 'ok', service: 'demo-shop' },
    },
  ]);

  console.log('Seed complete.');
  console.log('Demo login: demo@mockforge.dev / password123');
  console.log('Demo mock URL: /mock/demokey123456789/users');
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
