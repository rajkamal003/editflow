// Integration tests for dashboard stats, user isolation, and 404 JSON responses.
const Project = require('../src/models/Project');
const {
  app,
  request,
  connectTestDB,
  clearTestDB,
  closeTestDB,
  registerUser,
  createClient,
  createProject,
} = require('./setup');

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

beforeAll(async () => {
  await connectTestDB();
  await clearTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

describe('Dashboard API (/api/dashboard) and 404 handler', () => {
  test('computes dueThisWeek, overdue, pendingPayments, totalEarned, and statusCounts for current user only', async () => {
    const user1 = await registerUser({ email: 'editor1@example.com' });
    const user2 = await registerUser({ email: 'editor2@example.com' });

    const { client: c1 } = await createClient(user1.token, { name: 'Client One' });
    const { client: c2 } = await createClient(user2.token, { name: 'Client Two' });

    // User 1 projects using relative dates from today
    await createProject(user1.token, c1._id, {
      title: 'Due Soon',
      status: 'editing',
      deadline: daysFromNow(2),
      price: 3000,
    });
    await createProject(user1.token, c1._id, {
      title: 'Late Cut',
      status: 'review',
      deadline: daysFromNow(-3),
      price: 4000,
    });
    await createProject(user1.token, c1._id, {
      title: 'Awaiting Invoice',
      status: 'delivered',
      deadline: daysFromNow(10),
      price: 5500,
    });
    await createProject(user1.token, c1._id, {
      title: 'Completed Job',
      status: 'paid',
      deadline: daysFromNow(-1),
      price: 9000,
    });

    // User 2 project that must NOT appear in User 1's dashboard
    await createProject(user2.token, c2._id, {
      title: 'Other User Paid',
      status: 'paid',
      deadline: daysFromNow(1),
      price: 99999,
    });

    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${user1.token}`);

    expect(res.status).toBe(200);
    expect(res.body.dueThisWeek).toHaveLength(1);
    expect(res.body.dueThisWeek[0].title).toBe('Due Soon');

    expect(res.body.overdue).toHaveLength(1);
    expect(res.body.overdue[0].title).toBe('Late Cut');

    expect(res.body.pendingPayments).toEqual({ count: 1, amount: 5500 });
    expect(res.body.totalEarned).toBe(9000);
    expect(res.body.statusCounts).toEqual({
      editing: 1,
      review: 1,
      delivered: 1,
      paid: 1,
    });

    expect(res.body.monthlyEarnings).toHaveLength(6);
    expect(res.body.monthlyEarnings[5].total).toBe(9000);
    expect(res.body.weeklyActivity).toHaveLength(7);
    expect(res.body.totals.clients).toBe(1);
    expect(res.body.totals.projects).toBe(4);
    expect(res.body.totals.completedProjects).toBe(1);
    expect(res.body.recentProjects).toHaveLength(4);
    expect(res.body.recentProjects.every((p) => p.title !== 'Other User Paid')).toBe(true);
  });

  test('buckets monthlyEarnings by paidAt across earlier months and skips other users', async () => {
    const user1 = await registerUser({ email: 'a@example.com' });
    const user2 = await registerUser({ email: 'b@example.com' });
    const { client: c1 } = await createClient(user1.token);
    const { client: c2 } = await createClient(user2.token);

    const twoMonthsAgo = new Date();
    twoMonthsAgo.setDate(10);
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

    const { project: pastPaid } = await createProject(user1.token, c1._id, {
      title: 'Older Paid Film',
      status: 'paid',
      price: 12000,
    });
    await Project.updateOne({ _id: pastPaid._id }, { $set: { paidAt: twoMonthsAgo } });

    await createProject(user2.token, c2._id, {
      title: 'Other Editor Paid',
      status: 'paid',
      price: 50000,
    });

    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${user1.token}`);

    expect(res.status).toBe(200);
    expect(res.body.monthlyEarnings).toHaveLength(6);
    expect(res.body.monthlyEarnings[3].total).toBe(12000);
    expect(res.body.monthlyEarnings[5].total).toBe(0);
    expect(res.body.totalEarned).toBe(12000);
  });

  test('returns 404 with JSON for an unknown route', async () => {
    const res = await request(app).get('/api/unknown-route');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body.message).toBeTruthy();
  });
});
