// Integration tests for public/admin Portfolio gallery, Client history timeline, and Notifications.
const request = require('supertest');
const app = require('../src/app');
const Notification = require('../src/models/Notification');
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

afterAll(async () => {
  await closeTestDB();
});

describe('Portfolio Gallery, Client History Timeline & Notifications API', () => {
  test('public GET /api/portfolio exposes only approved items and restricts admin curation', async () => {
    const admin = await registerUser();
    const clientUser = await registerClientUser({ email: 'viewer@example.com' });

    // Create 1 approved + featured item and 1 unapproved draft
    const approvedRes = await request(app)
      .post('/api/portfolio')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Royal Wedding Reel',
        category: 'Wedding Cinematic Films',
        clientOrBrand: 'Kapoor Events',
        featured: true,
        isApproved: true,
      });
    expect(approvedRes.status).toBe(201);

    const draftRes = await request(app)
      .post('/api/portfolio')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Private Unapproved Draft',
        category: 'Corporate Films',
        isApproved: false,
      });
    expect(draftRes.status).toBe(201);

    // Public gallery only exposes approved items even with query overrides
    const publicRes = await request(app).get('/api/portfolio?isApproved=false');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.items).toHaveLength(1);
    expect(publicRes.body.items[0].title).toBe('Royal Wedding Reel');

    // Client role cannot access admin portfolio endpoint or create items
    const clientAdminRes = await request(app)
      .get('/api/portfolio/admin')
      .set('Authorization', `Bearer ${clientUser.token}`);
    expect(clientAdminRes.status).toBe(403);

    const clientPostRes = await request(app)
      .post('/api/portfolio')
      .set('Authorization', `Bearer ${clientUser.token}`)
      .send({ title: 'Unauthorized', category: 'Instagram Reels' });
    expect(clientPostRes.status).toBe(403);

    // Admin sees both items and can approve the draft
    const adminList = await request(app)
      .get('/api/portfolio/admin')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.items).toHaveLength(2);

    await request(app)
      .put(`/api/portfolio/${draftRes.body.item._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ isApproved: true });

    const afterApprove = await request(app).get('/api/portfolio');
    expect(afterApprove.body.items).toHaveLength(2);
  });

  test('GET /api/clients/:id returns chronological interaction timeline across projects, revisions, and payments', async () => {
    const admin = await registerUser();
    const { client } = await createClient(admin.token, {
      name: 'Timeline Client',
      company: 'Studio Peak',
      category: 'Commercials',
    });

    const { project } = await createProject(admin.token, client._id, {
      title: 'Product Launch Film',
      price: 15000,
      status: 'delivered',
    });

    await request(app)
      .post(`/api/projects/${project._id}/revisions`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ note: 'Trim intro titles by 2 seconds' });

    await request(app)
      .post('/api/payments/offline')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ projectId: project._id, amount: 15000, method: 'upi' });

    const detailRes = await request(app)
      .get(`/api/clients/${client._id}`)
      .set('Authorization', `Bearer ${admin.token}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.summary.totalBilled).toBe(15000);
    expect(detailRes.body.summary.totalPaid).toBe(15000);
    expect(detailRes.body.payments).toHaveLength(1);
    expect(detailRes.body.timeline.some((ev) => ev.kind === 'project')).toBe(true);
    expect(detailRes.body.timeline.some((ev) => ev.kind === 'revision')).toBe(true);
    expect(detailRes.body.timeline.some((ev) => ev.kind === 'payment')).toBe(true);
  });

  test('notifications are recipient-scoped and support mark-read and read-all', async () => {
    const userA = await registerUser();
    const userB = await registerUser();

    const notifA1 = await Notification.create({
      recipient: userA.user._id,
      title: 'New request',
      message: 'Project submitted',
    });
    await Notification.create({
      recipient: userA.user._id,
      title: 'Payment received',
      message: 'Invoice paid',
    });
    const notifB = await Notification.create({
      recipient: userB.user._id,
      title: 'Other user alert',
      message: 'Private to B',
    });

    const listA = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(listA.status).toBe(200);
    expect(listA.body.notifications).toHaveLength(2);
    expect(listA.body.unreadCount).toBe(2);

    // User A cannot mark User B's notification read
    const crossRead = await request(app)
      .patch(`/api/notifications/${notifB._id}/read`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(crossRead.status).toBe(404);

    // Mark single notification read
    const singleRead = await request(app)
      .patch(`/api/notifications/${notifA1._id}/read`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(singleRead.status).toBe(200);
    expect(singleRead.body.notification.isRead).toBe(true);

    // Mark remaining notifications read
    const allRead = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(allRead.status).toBe(200);

    const listAfter = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(listAfter.body.unreadCount).toBe(0);
  });
});
