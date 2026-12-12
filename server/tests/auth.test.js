// Integration tests for registration, captcha login, profile/password, and OTP reset.
jest.mock('../src/utils/mailer', () => ({
  sendEmail: jest.fn().mockResolvedValue(),
}));

const Client = require('../src/models/Client');
const PasswordReset = require('../src/models/PasswordReset');
const User = require('../src/models/User');
const { _store: captchaStore, getCaptchaAnswerForTest } = require('../src/utils/captcha');
const { sendEmail } = require('../src/utils/mailer');
const {
  app,
  request,
  connectTestDB,
  clearTestDB,
  closeTestDB,
  registerUser,
  registerClientUser,
  solveCaptcha,
} = require('./setup');

beforeAll(async () => {
  await connectTestDB();
  await clearTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  captchaStore.clear();
  jest.clearAllMocks();
});

afterAll(async () => {
  await closeTestDB();
});

const extractOtpFromMail = () => {
  const call = sendEmail.mock.calls[sendEmail.mock.calls.length - 1][0];
  const match = call.text.match(/\b(\d{6})\b/);
  return match ? match[1] : null;
};

describe('Auth API (/api/auth)', () => {
  test('registers a public client user, ignores spoofed role, links Client profile, and omits password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alex Client',
      email: 'alex@example.com',
      password: 'password123',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({
      name: 'Alex Client',
      email: 'alex@example.com',
      role: 'client',
    });
    expect(res.body.user.password).toBeUndefined();

    const linkedClient = await Client.findOne({ accountUser: res.body.user._id });
    expect(linkedClient).toBeTruthy();
  });

  test('blocks client role from admin-only endpoints with 403', async () => {
    const { token } = await registerClientUser();

    const clientsRes = await request(app)
      .get('/api/clients')
      .set('Authorization', `Bearer ${token}`);
    expect(clientsRes.status).toBe(403);

    const projectsRes = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${token}`);
    expect(projectsRes.status).toBe(403);

    const dashRes = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(dashRes.status).toBe(403);
  });

  test('preserves legacy users without role as admin when migrated', async () => {
    const inserted = await User.collection.insertOne({
      name: 'Legacy Editor',
      email: 'legacy@example.com',
      password: 'hashedpasswordplaceholder',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await User.updateMany({ role: { $exists: false } }, { $set: { role: 'admin' } });
    const migrated = await User.findById(inserted.insertedId);
    expect(migrated.role).toBe('admin');
  });

  test('returns 409 when email already exists', async () => {
    await registerUser({ email: 'alex@example.com' });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Another User',
      email: 'alex@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(409);
  });

  test('returns 400 for an invalid email on register', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alex Editor',
      email: 'not-an-email',
      password: 'password123',
    });

    expect(res.status).toBe(400);
    expect(res.body.errors.some((e) => e.field === 'email')).toBe(true);
  });

  test('returns 400 when password is shorter than 6 characters', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alex Editor',
      email: 'alex@example.com',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.errors.some((e) => e.field === 'password')).toBe(true);
  });

  test('logs in a registered user with valid case-insensitive SVG captcha and omits answer from API', async () => {
    await registerUser({ email: 'alex@example.com', password: 'password123' });
    const capRes = await request(app).get('/api/auth/captcha');
    expect(capRes.status).toBe(200);
    expect(capRes.body.svg).toContain('<svg');
    expect(capRes.body.answer).toBeUndefined();

    const answer = getCaptchaAnswerForTest(capRes.body.captchaId);
    expect(answer).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    expect(captchaStore.get(capRes.body.captchaId).answerHash).not.toBe(answer);

    const res = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'password123',
      captchaId: capRes.body.captchaId,
      captchaAnswer: answer.toLowerCase(),
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('alex@example.com');
    expect(res.body.user.password).toBeUndefined();
  });

  test('returns 401 with the same message for wrong password and unknown email', async () => {
    await registerUser({ email: 'alex@example.com', password: 'password123' });

    const wrongPass = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'wrongpassword',
      ...(await solveCaptcha()),
    });

    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'password123',
      ...(await solveCaptcha()),
    });

    expect(wrongPass.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPass.body.message).toBe(unknownEmail.body.message);
  });

  test('rejects wrong captcha answer, captcha reuse, and expired captcha with 400', async () => {
    await registerUser({ email: 'alex@example.com', password: 'password123' });

    // Wrong answer
    const c1 = await solveCaptcha();
    const wrongAns = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'password123',
      captchaId: c1.captchaId,
      captchaAnswer: '9999',
    });
    expect(wrongAns.status).toBe(400);

    // Reuse of a valid captcha after one login
    const c2 = await solveCaptcha();
    const firstUse = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'password123',
      ...c2,
    });
    expect(firstUse.status).toBe(200);

    const secondUse = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'password123',
      ...c2,
    });
    expect(secondUse.status).toBe(400);

    // Expired captcha
    const c3 = await solveCaptcha();
    captchaStore.get(c3.captchaId).expiresAt = Date.now() - 1000;
    const expiredRes = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'password123',
      ...c3,
    });
    expect(expiredRes.status).toBe(400);
  });

  test('GET /api/auth/me returns the current user with a valid token', async () => {
    const { token } = await registerUser({ name: 'Alex', email: 'alex@example.com' });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('alex@example.com');
    expect(res.body.user.password).toBeUndefined();
  });

  test('GET /api/auth/me returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('GET /api/auth/me returns 401 with a malformed token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not.a.real.token');

    expect(res.status).toBe(401);
  });

  test('PUT /api/auth/profile updates the signed-in user name', async () => {
    const { token } = await registerUser({ name: 'Old Name', email: 'alex@example.com' });

    const res = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'New Name' });

    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('New Name');
  });

  test('PUT /api/auth/password rejects wrong current password and updates on valid input', async () => {
    const { token } = await registerUser({ email: 'alex@example.com', password: 'password123' });

    const badRes = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'wrongpassword', newPassword: 'newpassword123' });
    expect(badRes.status).toBe(400);

    const okRes = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'password123', newPassword: 'newpassword123' });
    expect(okRes.status).toBe(200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'newpassword123',
      ...(await solveCaptcha()),
    });
    expect(loginNew.status).toBe(200);
  });

  test('forgot-password returns same 200 message for unknown and known emails and respects cooldown', async () => {
    await registerUser({ email: 'alex@example.com', password: 'password123' });

    const unknownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'missing@example.com' });
    expect(unknownRes.status).toBe(200);
    expect(sendEmail).not.toHaveBeenCalled();

    const knownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'alex@example.com' });
    expect(knownRes.status).toBe(200);
    expect(knownRes.body.message).toBe(unknownRes.body.message);
    expect(sendEmail).toHaveBeenCalledTimes(1);

    const otp = extractOtpFromMail();
    expect(otp).toMatch(/^\d{6}$/);

    // Stored OTP must be hashed, never plaintext
    const stored = await PasswordReset.findOne({ email: 'alex@example.com' });
    expect(stored.otpHash).not.toBe(otp);

    // 60s resend cooldown prevents sending a second email immediately
    const cooldownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'alex@example.com' });
    expect(cooldownRes.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  test('reset-password handles wrong OTP, max attempts, expired OTP, and valid reset', async () => {
    await registerUser({ email: 'alex@example.com', password: 'password123' });

    await request(app).post('/api/auth/forgot-password').send({ email: 'alex@example.com' });
    const otp = extractOtpFromMail();
    const wrongOtp = otp === '123456' ? '654321' : '123456';

    // 5 wrong attempts allowed; 6th returns 429
    for (let i = 0; i < 5; i += 1) {
      const failRes = await request(app).post('/api/auth/reset-password').send({
        email: 'alex@example.com',
        otp: wrongOtp,
        newPassword: 'newpassword123',
      });
      expect(failRes.status).toBe(400);
    }

    const lockedRes = await request(app).post('/api/auth/reset-password').send({
      email: 'alex@example.com',
      otp,
      newPassword: 'newpassword123',
    });
    expect(lockedRes.status).toBe(429);

    // Simulate expired OTP
    await PasswordReset.updateOne(
      { email: 'alex@example.com' },
      { $set: { expiresAt: new Date(Date.now() - 1000), attempts: 0 } }
    );
    const expiredRes = await request(app).post('/api/auth/reset-password').send({
      email: 'alex@example.com',
      otp,
      newPassword: 'newpassword123',
    });
    expect(expiredRes.status).toBe(400);

    // Fresh OTP succeeds, invalidates OTP, and allows login with new password
    jest.clearAllMocks();
    await request(app).post('/api/auth/forgot-password').send({ email: 'alex@example.com' });
    const freshOtp = extractOtpFromMail();

    const resetOk = await request(app).post('/api/auth/reset-password').send({
      email: 'alex@example.com',
      otp: freshOtp,
      newPassword: 'brandnewpassword',
    });
    expect(resetOk.status).toBe(200);

    // Reusing the same OTP must fail
    const reuseRes = await request(app).post('/api/auth/reset-password').send({
      email: 'alex@example.com',
      otp: freshOtp,
      newPassword: 'anotherpassword',
    });
    expect(reuseRes.status).toBe(400);

    const loginOk = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'brandnewpassword',
      ...(await solveCaptcha()),
    });
    expect(loginOk.status).toBe(200);
  });
});
