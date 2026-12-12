// Integration tests for projects CRUD, validation, user isolation, and embedded revisions.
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

describe('Projects API (/api/projects)', () => {
  test('creates a project successfully', async () => {
    const { token } = await registerUser();
    const { client } = await createClient(token);

    const { project, res } = await createProject(token, client._id, {
      title: 'Launch Trailer',
      price: 12000,
    });

    expect(res.status).toBe(201);
    expect(project.title).toBe('Launch Trailer');
    expect(project.price).toBe(12000);
    expect(project.status).toBe('editing');
  });

  test('returns 400 for missing title, negative price, invalid date, or invalid status', async () => {
    const { token } = await registerUser();
    const { client } = await createClient(token);
    const validDeadline = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

    const missingTitle = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ client: client._id, deadline: validDeadline, price: 1000 });
    expect(missingTitle.status).toBe(400);

    const negPrice = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ client: client._id, title: 'Cut', deadline: validDeadline, price: -50 });
    expect(negPrice.status).toBe(400);

    const badDate = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ client: client._id, title: 'Cut', deadline: 'not-a-date', price: 500 });
    expect(badDate.status).toBe(400);

    const badStatus = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        client: client._id,
        title: 'Cut',
        deadline: validDeadline,
        price: 500,
        status: 'cancelled',
      });
    expect(badStatus.status).toBe(400);
  });

  test('cannot create a project using another user client', async () => {
    const user1 = await registerUser({ email: 'one@example.com' });
    const user2 = await registerUser({ email: 'two@example.com' });
    const { client } = await createClient(user1.token);

    const { res } = await createProject(user2.token, client._id);
    expect(res.status).toBe(404);
  });

  test('filters projects by ?status= query parameter', async () => {
    const { token } = await registerUser();
    const { client } = await createClient(token);
    await createProject(token, client._id, { title: 'Edit Cut', status: 'editing' });
    await createProject(token, client._id, { title: 'Paid Cut', status: 'paid' });

    const res = await request(app)
      .get('/api/projects?status=editing')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.projects).toHaveLength(1);
    expect(res.body.projects[0].title).toBe('Edit Cut');
  });

  test('updates only status and deletes a project', async () => {
    const { token } = await registerUser();
    const { client } = await createClient(token);
    const { project } = await createProject(token, client._id, {
      title: 'Docu Cut',
      price: 7500,
      status: 'editing',
    });

    const updated = await request(app)
      .put(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'review' });

    expect(updated.status).toBe(200);
    expect(updated.body.project.status).toBe('review');
    expect(updated.body.project.title).toBe('Docu Cut');
    expect(updated.body.project.price).toBe(7500);

    const deleted = await request(app)
      .delete(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(200);
  });

  test('prevents a second user from reading, updating, or deleting another user project', async () => {
    const user1 = await registerUser({ email: 'one@example.com' });
    const user2 = await registerUser({ email: 'two@example.com' });
    const { client } = await createClient(user1.token);
    const { project } = await createProject(user1.token, client._id);

    const listRes = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${user2.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.projects).toHaveLength(0);

    const getRes = await request(app)
      .get(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${user2.token}`);
    expect(getRes.status).toBe(404);

    const putRes = await request(app)
      .put(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ status: 'paid' });
    expect(putRes.status).toBe(404);

    const delRes = await request(app)
      .delete(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${user2.token}`);
    expect(delRes.status).toBe(404);
  });

  test('ignores unknown or protected fields like user in request body', async () => {
    const user1 = await registerUser({ email: 'one@example.com' });
    const user2 = await registerUser({ email: 'two@example.com' });
    const { client } = await createClient(user1.token);

    const { project, res } = await createProject(user1.token, client._id, {
      user: user2.user._id,
      extraField: 'should-be-ignored',
    });

    expect(res.status).toBe(201);
    expect(project.user).toBe(user1.user._id);
    expect(project.extraField).toBeUndefined();
  });

  test('rejects updating a project to use another user client', async () => {
    const user1 = await registerUser({ email: 'one@example.com' });
    const user2 = await registerUser({ email: 'two@example.com' });
    const { client: c1 } = await createClient(user1.token, { name: 'User1 Client' });
    const { client: c2 } = await createClient(user2.token, { name: 'User2 Client' });
    const { project } = await createProject(user1.token, c1._id);

    const res = await request(app)
      .put(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ client: c2._id });

    expect(res.status).toBe(404);
  });

  test('sets paidAt when status becomes paid and clears it when status leaves paid', async () => {
    const { token } = await registerUser();
    const { client } = await createClient(token);
    const { project } = await createProject(token, client._id, { status: 'delivered' });

    expect(project.paidAt).toBeNull();

    const markPaid = await request(app)
      .put(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'paid' });

    expect(markPaid.status).toBe(200);
    expect(markPaid.body.project.paidAt).toBeTruthy();

    const moveBack = await request(app)
      .put(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'review' });

    expect(moveBack.status).toBe(200);
    expect(moveBack.body.project.paidAt).toBeNull();
  });
});

describe('Revisions API (/api/projects/:id/revisions)', () => {
  test('adds a revision, rejects empty note, deletes revision, and 404s on wrong id', async () => {
    const { token } = await registerUser();
    const { client } = await createClient(token);
    const { project } = await createProject(token, client._id);

    const emptyRes = await request(app)
      .post(`/api/projects/${project._id}/revisions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: '   ' });
    expect(emptyRes.status).toBe(400);

    const addRes = await request(app)
      .post(`/api/projects/${project._id}/revisions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'Color grade intro warmer' });
    expect(addRes.status).toBe(201);
    expect(addRes.body.project.revisions).toHaveLength(1);

    const revId = addRes.body.project.revisions[0]._id;
    const delRes = await request(app)
      .delete(`/api/projects/${project._id}/revisions/${revId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.project.revisions).toHaveLength(0);

    const missingId = new mongoose.Types.ObjectId();
    const notFoundRes = await request(app)
      .delete(`/api/projects/${project._id}/revisions/${missingId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(notFoundRes.status).toBe(404);
  });

  test('prevents a second user from adding a revision to the first user project', async () => {
    const user1 = await registerUser({ email: 'one@example.com' });
    const user2 = await registerUser({ email: 'two@example.com' });
    const { client } = await createClient(user1.token);
    const { project } = await createProject(user1.token, client._id);

    const res = await request(app)
      .post(`/api/projects/${project._id}/revisions`)
      .set('Authorization', `Bearer ${user2.token}`)
      .send({ note: 'Unauthorized note' });

    expect(res.status).toBe(404);
  });

  test('prevents a second user from deleting a revision from the first user project', async () => {
    const user1 = await registerUser({ email: 'one@example.com' });
    const user2 = await registerUser({ email: 'two@example.com' });
    const { client } = await createClient(user1.token);
    const { project } = await createProject(user1.token, client._id);

    const addRes = await request(app)
      .post(`/api/projects/${project._id}/revisions`)
      .set('Authorization', `Bearer ${user1.token}`)
      .send({ note: 'Keep this note' });
    const revId = addRes.body.project.revisions[0]._id;

    const delRes = await request(app)
      .delete(`/api/projects/${project._id}/revisions/${revId}`)
      .set('Authorization', `Bearer ${user2.token}`);

    expect(delRes.status).toBe(404);
  });
});
