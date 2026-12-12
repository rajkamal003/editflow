// Integration tests for offline/Razorpay payments, HMAC verification, analytics reports, and history.
const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const Client = require('../src/models/Client');
const Project = require('../src/models/Project');
const {
  clearTestDB,
  closeTestDB,
  connectTestDB,
  createClient,
  createProject,
  registerClientUser,
  registerUser,
} = require('./setup');

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterEach(() => {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  jest.restoreAllMocks();
});

afterAll(async () => {
  await closeTestDB();
});

describe('Payments, Razorpay Test Mode, Reports & History API', () => {
  test('records offline advance and balance payments, settles project, and enforces RBAC', async () => {
    const admin = await registerUser();
    const { client } = await createClient(admin.token, { name: 'Riya Films' });
    const { project } = await createProject(admin.token, client._id, {
      title: 'Wedding teaser edit',
      price: 10000,
      status: 'delivered',
    });

    const clientUser = await registerClientUser({ email: 'clientonly@example.com' });

    // Client cannot record offline admin payments
    const blockedRes = await request(app)
      .post('/api/payments/offline')
      .set('Authorization', `Bearer ${clientUser.token}`)
      .send({ projectId: project._id, amount: 5000 });
    expect(blockedRes.status).toBe(403);

    // Advance payment leaves project partially paid
    const advRes = await request(app)
      .post('/api/payments/offline')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        projectId: project._id,
        amount: 4000,
        method: 'upi',
        paymentType: 'advance',
        transactionRef: 'UTR-1001',
      });
    expect(advRes.status).toBe(201);
    expect(advRes.body.summary.paidTotal).toBe(4000);
    expect(advRes.body.summary.remaining).toBe(6000);
    expect(advRes.body.project.paymentStatus).toBe('partially_paid');
    expect(advRes.body.project.status).toBe('delivered');

    // Overpayment is rejected
    const overRes = await request(app)
      .post('/api/payments/offline')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ projectId: project._id, amount: 7000 });
    expect(overRes.status).toBe(400);

    // Final balance marks project paid with paidAt
    const balRes = await request(app)
      .post('/api/payments/offline')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        projectId: project._id,
        amount: 6000,
        method: 'netbanking',
        paymentType: 'balance',
        transactionRef: 'NEFT-2002',
      });
    expect(balRes.status).toBe(201);
    expect(balRes.body.summary.remaining).toBe(0);
    expect(balRes.body.project.status).toBe('paid');
    expect(balRes.body.project.paidAt).toBeTruthy();
  });

  test('verifies Razorpay HMAC signatures and rejects tampered payloads or unconfigured gateway', async () => {
    const admin = await registerUser();
    const portalUser = await registerClientUser({ email: 'portalpay@example.com' });

    const clientDoc = await Client.create({
      user: admin.user._id,
      accountUser: portalUser.user._id,
      name: 'Portal Pay Client',
      email: 'portalpay@example.com',
    });

    const project = await Project.create({
      user: admin.user._id,
      client: clientDoc._id,
      title: 'Instagram product reel',
      category: 'Product Advertisements',
      deadline: new Date(Date.now() + 4 * 86400000),
      price: 8000,
      status: 'delivered',
    });

    // Without keys configured, config reports false and order returns 503
    const cfgBefore = await request(app)
      .get('/api/payments/config')
      .set('Authorization', `Bearer ${portalUser.token}`);
    expect(cfgBefore.status).toBe(200);
    expect(cfgBefore.body.razorpayConfigured).toBe(false);

    const unconfiguredOrder = await request(app)
      .post('/api/payments/razorpay/order')
      .set('Authorization', `Bearer ${portalUser.token}`)
      .send({ projectId: project._id, amount: 8000 });
    expect(unconfiguredOrder.status).toBe(503);

    // Configure test keys and mock Razorpay /v1/orders fetch
    process.env.RAZORPAY_KEY_ID = 'rzp_test_123456';
    process.env.RAZORPAY_KEY_SECRET = 'secret_test_key';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'webhook_secret_test';

    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'order_test_999', amount: 800000, currency: 'INR' }),
    });

    const orderRes = await request(app)
      .post('/api/payments/razorpay/order')
      .set('Authorization', `Bearer ${portalUser.token}`)
      .send({ projectId: project._id, amount: 8000 });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.order.id).toBe('order_test_999');

    // Invalid signature must fail and NOT mark project paid
    const badVerify = await request(app)
      .post('/api/payments/razorpay/verify')
      .set('Authorization', `Bearer ${portalUser.token}`)
      .send({
        razorpay_order_id: 'order_test_999',
        razorpay_payment_id: 'pay_test_111',
        razorpay_signature: 'invalid_tampered_signature',
      });
    expect(badVerify.status).toBe(400);

    const stillUnpaid = await Project.findById(project._id);
    expect(stillUnpaid.status).toBe('delivered');

    // Reset order back to pending via second order and verify valid HMAC + webhook
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'order_test_1000', amount: 800000, currency: 'INR' }),
    });
    await request(app)
      .post('/api/payments/razorpay/order')
      .set('Authorization', `Bearer ${portalUser.token}`)
      .send({ projectId: project._id, amount: 8000 });

    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update('order_test_1000|pay_test_222')
      .digest('hex');

    const goodVerify = await request(app)
      .post('/api/payments/razorpay/verify')
      .set('Authorization', `Bearer ${portalUser.token}`)
      .send({
        razorpay_order_id: 'order_test_1000',
        razorpay_payment_id: 'pay_test_222',
        razorpay_signature: validSig,
      });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.project.status).toBe('paid');

    // Webhook with invalid signature is rejected
    const badWebhook = await request(app)
      .post('/api/payments/razorpay/webhook')
      .set('x-razorpay-signature', 'bad_sig')
      .send({ event: 'payment.captured' });
    expect(badWebhook.status).toBe(400);
  });

  test('computes analytics, saves/deletes report snapshots, and filters preserved history', async () => {
    const admin = await registerUser();
    const { client } = await createClient(admin.token, { name: 'Studio Client' });
    const { project: proj } = await createProject(admin.token, client._id, {
      title: 'Corporate Launch Edit',
      category: 'Corporate Videos',
      price: 25000,
      status: 'paid',
    });

    const analyticsRes = await request(app)
      .get('/api/reports/analytics')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.summary.totalProjects).toBe(1);
    expect(analyticsRes.body.summary.totalRevenue).toBe(25000);
    expect(analyticsRes.body.categoryDistribution[0].category).toBe('Corporate Videos');

    const saveRepRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ title: 'Monthly Revenue Audit' });
    expect(saveRepRes.status).toBe(201);
    expect(saveRepRes.body.report.metrics.summary.totalRevenue).toBe(25000);

    // Archive project via update and verify history filter
    await request(app)
      .put(`/api/projects/${proj._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isArchived: true });

    const histArchived = await request(app)
      .get('/api/reports/history?archived=only')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(histArchived.status).toBe(200);
    expect(histArchived.body.projects).toHaveLength(1);
    expect(histArchived.body.reports).toHaveLength(1);

    const delRepRes = await request(app)
      .delete(`/api/reports/${saveRepRes.body.report._id}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(delRepRes.status).toBe(200);
  });
});
