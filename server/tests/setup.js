// Connects to the isolated *_test database, wipes collections safely, and provides API test helpers.
require('dotenv').config();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const { getCaptchaAnswerForTest } = require('../src/utils/captcha');

const getTestUri = () => {
  const uri = process.env.MONGO_URI_TEST;
  if (!uri) {
    throw new Error('MONGO_URI_TEST is missing in .env');
  }
  const dbName = uri.split('/').pop().split('?')[0];
  if (!dbName.endsWith('_test')) {
    throw new Error(`Unsafe test database "${dbName}": name must end with "_test"`);
  }
  return uri;
};

const connectTestDB = async () => {
  const uri = getTestUri();
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }
  if (!mongoose.connection.name.endsWith('_test')) {
    throw new Error(`Unsafe connected database "${mongoose.connection.name}"`);
  }
};

const clearTestDB = async () => {
  if (!mongoose.connection.name.endsWith('_test')) {
    throw new Error('Refusing to clear non-test database');
  }
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
};

const closeTestDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};

let userCounter = 0;

// Fetches a text SVG captcha and retrieves its answer via the test-only helper.
const solveCaptcha = async () => {
  const res = await request(app).get('/api/auth/captcha');
  const captchaAnswer = getCaptchaAnswerForTest(res.body.captchaId);
  return { captchaId: res.body.captchaId, captchaAnswer };
};

// Creates an admin/editor user in the test DB and returns { user, token }.
const registerUser = async (overrides = {}) => {
  userCounter += 1;
  const user = await User.create({
    name: `Test Editor ${userCounter}`,
    email: `editor${userCounter}@example.com`,
    password: 'password123',
    role: 'admin',
    ...overrides,
  });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
  return { user: { _id: String(user._id), name: user.name, email: user.email, role: user.role }, token };
};

// Registers a public client account through POST /api/auth/register.
const registerClientUser = async (overrides = {}) => {
  userCounter += 1;
  const payload = {
    name: `Test Client ${userCounter}`,
    email: `clientuser${userCounter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return { user: res.body.user, token: res.body.token, res };
};

// Creates a client via the API using the given admin auth token.
const createClient = async (token, overrides = {}) => {
  const payload = {
    name: 'Studio Nine',
    email: 'client@example.com',
    ...overrides,
  };
  const res = await request(app)
    .post('/api/clients')
    .set('Authorization', `Bearer ${token}`)
    .send(payload);
  return { client: res.body.client, res };
};

// Creates a project via the API for a given client.
const createProject = async (token, clientId, overrides = {}) => {
  const nextWeek = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const payload = {
    client: clientId,
    title: 'Sample Video Cut',
    deadline: nextWeek,
    price: 5000,
    status: 'editing',
    ...overrides,
  };
  const res = await request(app)
    .post('/api/projects')
    .set('Authorization', `Bearer ${token}`)
    .send(payload);
  return { project: res.body.project, res };
};

module.exports = {
  app,
  request,
  connectTestDB,
  clearTestDB,
  closeTestDB,
  registerUser,
  registerClientUser,
  solveCaptcha,
  createClient,
  createProject,
};
