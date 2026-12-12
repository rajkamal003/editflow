// Integration tests for client CRUD, validation, user isolation, and delete protection.
const mongoose = require('mongoose');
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

describe('Clients API (/api/clients)', () => {
  test('creates, lists, fetches, updates, and deletes a client', async () => {
    const { token } = await registerUser();

    const created = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Studio Nine', email: 'hello@studionine.com', notes: '4K edits' });

    expect(created.status).toBe(201);
    const id = created.body.client._id;

    const list = await request(app)
      .get('/api/clients')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.clients).toHaveLength(1);

    const one = await request(app)
      .get(`/api/clients/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(one.status).toBe(200);
    expect(one.body.client.name).toBe('Studio Nine');

    const updated = await request(app)
      .put(`/api/clients/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ notes: 'Prefers ProRes' });
    expect(updated.status).toBe(200);
    expect(updated.body.client.notes).toBe('Prefers ProRes');

    const deleted = await request(app)
      .delete(`/api/clients/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(200);
  });

  test('returns 400 when creating a client with an empty name', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.errors.some((e) => e.field === 'name')).toBe(true);
  });

  test('returns 400 for an invalid client id', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .get('/api/clients/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  test('returns 404 for an unknown client id', async () => {
    const { token } = await registerUser();
    const unknownId = new mongoose.Types.ObjectId();

    const res = await request(app)
      .get(`/api/clients/${unknownId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  test('returns 401 when accessing clients without a token', async () => {
    const res = await request(app).get('/api/clients');
    expect(res.status).toBe(401);
  });

  test('prevents a second user from seeing, updating, or deleting the first user client', async () => {
    const user1 = await registerUser({ email: 'one@example.com' });
    const user2 = await registerUser({ email: 'two@example.com' });
    const { client } = await createClient(user1.token, { name: 'Private Client' });

    const listRes = await request(app)
      .get('/api/clients')
      .set('Authorization', `Bearer ${user2.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.clients).toHaveLength(0);

    const getRes = await request(app)
      .get(`/api/clients/${client._id}`)
      .set('Authorization', `Bearer ${user2.token}`);
    expect(getRes.status).toBe(404);

    const putRes = await request(app)
      .put(`/api/clients/${client._id}`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ name: 'Hijacked' });
    expect(putRes.status).toBe(404);

    const delRes = await request(app)
      .delete(`/api/clients/${client._id}`)
      .set('Authorization', `Bearer ${user2.token}`);
    expect(delRes.status).toBe(404);
  });

  test('returns 409 when deleting a client that still has projects', async () => {
    const { token } = await registerUser();
    const { client } = await createClient(token);
    await createProject(token, client._id);

    const res = await request(app)
      .delete(`/api/clients/${client._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(409);
  });

  test('GET /api/clients/:id returns billing summary and projects for that client only', async () => {
    const user1 = await registerUser({ email: 'one@example.com' });
    const user2 = await registerUser({ email: 'two@example.com' });
    const { client } = await createClient(user1.token, { name: 'Sneha Kapoor' });

    await createProject(user1.token, client._id, { title: 'Film A', price: 10000, status: 'paid' });
    await createProject(user1.token, client._id, { title: 'Film B', price: 6000, status: 'delivered' });

    const res = await request(app)
      .get(`/api/clients/${client._id}`)
      .set('Authorization', `Bearer ${user1.token}`);

    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({
      totalBilled: 16000,
      totalPaid: 10000,
      outstanding: 6000,
      projectCount: 2,
    });
    expect(res.body.projects).toHaveLength(2);

    const otherRes = await request(app)
      .get(`/api/clients/${client._id}`)
      .set('Authorization', `Bearer ${user2.token}`);
    expect(otherRes.status).toBe(404);
  });
});
