// Integration tests for private multer uploads, RBAC downloads, and Book My Video requests.
const fs = require('fs');
const path = require('path');
const Notification = require('../src/models/Notification');
const { getUploadDir } = require('../src/middleware/upload');
const {
  app,
  request,
  connectTestDB,
  clearTestDB,
  closeTestDB,
  registerUser,
  registerClientUser,
} = require('./setup');

const clearTestUploads = () => {
  const dir = getUploadDir();
  if (fs.existsSync(dir)) {
    for (const name of fs.readdirSync(dir)) {
      fs.unlinkSync(path.join(dir, name));
    }
  }
};

beforeAll(async () => {
  await connectTestDB();
  await clearTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  clearTestUploads();
});

afterAll(async () => {
  clearTestUploads();
  await closeTestDB();
});

describe('Book My Video & Private File Uploads', () => {
  test('client submits a 6-step video request, creating project and admin notification', async () => {
    const admin = await registerUser({ email: 'admin@example.com' });
    const client = await registerClientUser({ email: 'client1@example.com' });

    const res = await request(app)
      .post('/api/client-portal/requests')
      .set('Authorization', `Bearer ${client.token}`)
      .send({
        service: 'Wedding Video Editing',
        title: 'Jaipur Sangeet Highlight',
        description: '4K highlight cut with acoustic bed',
        deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        editingSpecs: { resolution: '4K UHD', style: 'Cinematic' },
        subtitleSpecs: { needed: true, language: 'English' },
        deliverySpecs: { platform: 'YouTube', versionsCount: 2 },
      });

    expect(res.status).toBe(201);
    expect(res.body.project.status).toBe('submitted');
    expect(res.body.project.title).toBe('Jaipur Sangeet Highlight');

    const adminNotifs = await Notification.find({ recipient: admin.user._id });
    expect(adminNotifs.some((n) => n.type === 'new_editing_request')).toBe(true);
  });

  test('uploads valid media, rejects unsupported extension, and enforces size limit', async () => {
    await registerUser({ email: 'admin@example.com' });
    const client = await registerClientUser({ email: 'client1@example.com' });

    const reqRes = await request(app)
      .post('/api/client-portal/requests')
      .set('Authorization', `Bearer ${client.token}`)
      .send({
        service: 'YouTube Video Editing',
        title: 'Tech Review Episode',
        deadline: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
      });
    const projectId = reqRes.body.project._id;

    // Valid upload (.mp4 + .srt)
    const okUpload = await request(app)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${client.token}`)
      .field('projectId', projectId)
      .field('kind', 'raw')
      .attach('files', Buffer.from('fake-mp4-bytes'), 'clip.mp4')
      .attach('files', Buffer.from('1\n00:00:00,000 --> 00:00:01,000\nHi\n'), 'captions.srt');

    expect(okUpload.status).toBe(201);
    expect(okUpload.body.files).toHaveLength(2);
    expect(okUpload.body.files[0].storagePath).toBeUndefined();

    // Unsupported file type (.exe)
    const badType = await request(app)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${client.token}`)
      .field('projectId', projectId)
      .field('kind', 'raw')
      .attach('files', Buffer.from('MZ'), 'malware.exe');
    expect(badType.status).toBe(400);

    // Oversized file when MAX_UPLOAD_MB is small
    const prevMax = process.env.MAX_UPLOAD_MB;
    process.env.MAX_UPLOAD_MB = '0.0001'; // ~104 bytes
    const tooBig = await request(app)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${client.token}`)
      .field('projectId', projectId)
      .field('kind', 'raw')
      .attach('files', Buffer.alloc(1024, 'a'), 'large.mp4');
    process.env.MAX_UPLOAD_MB = prevMax;

    expect(tooBig.status).toBe(400);
  });

  test('enforces private file download RBAC and deliverable role checks', async () => {
    const admin = await registerUser({ email: 'admin@example.com' });
    const client1 = await registerClientUser({ email: 'c1@example.com' });
    const client2 = await registerClientUser({ email: 'c2@example.com' });

    const reqRes = await request(app)
      .post('/api/client-portal/requests')
      .set('Authorization', `Bearer ${client1.token}`)
      .send({
        service: 'Instagram Reel Editing',
        title: 'Launch Reel',
        deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      });
    const projectId = reqRes.body.project._id;

    // Client cannot upload deliverable
    const clientDeliv = await request(app)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${client1.token}`)
      .field('projectId', projectId)
      .field('kind', 'deliverable')
      .attach('files', Buffer.from('final'), 'final.mp4');
    expect(clientDeliv.status).toBe(403);

    // Client 1 uploads raw media
    const rawRes = await request(app)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${client1.token}`)
      .field('projectId', projectId)
      .field('kind', 'raw')
      .attach('files', Buffer.from('raw-video-content'), 'raw.mp4');
    const fileId = rawRes.body.files[0]._id;

    // Unauthenticated download -> 401
    const unauthDl = await request(app).get(`/api/files/${fileId}/download`);
    expect(unauthDl.status).toBe(401);

    // Client 2 download & list -> 403
    const c2List = await request(app)
      .get(`/api/files/project/${projectId}`)
      .set('Authorization', `Bearer ${client2.token}`);
    expect(c2List.status).toBe(403);

    const c2Dl = await request(app)
      .get(`/api/files/${fileId}/download`)
      .set('Authorization', `Bearer ${client2.token}`);
    expect(c2Dl.status).toBe(403);

    // Client 1 & Admin can download -> 200
    const c1Dl = await request(app)
      .get(`/api/files/${fileId}/download`)
      .set('Authorization', `Bearer ${client1.token}`);
    expect(c1Dl.status).toBe(200);

    const adminDl = await request(app)
      .get(`/api/files/${fileId}/download`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminDl.status).toBe(200);

    // Admin can upload deliverable -> 201
    const adminDeliv = await request(app)
      .post('/api/files/upload')
      .set('Authorization', `Bearer ${admin.token}`)
      .field('projectId', projectId)
      .field('kind', 'deliverable')
      .attach('files', Buffer.from('final-cut'), 'final.mp4');
    expect(adminDeliv.status).toBe(201);
  });

  test('client can request revision on own project, blocked from other client projects', async () => {
    await registerUser({ email: 'admin@example.com' });
    const client1 = await registerClientUser({ email: 'c1@example.com' });
    const client2 = await registerClientUser({ email: 'c2@example.com' });

    const reqRes = await request(app)
      .post('/api/client-portal/requests')
      .set('Authorization', `Bearer ${client1.token}`)
      .send({
        service: 'Travel Video Editing',
        title: 'Ladakh Vlog',
        deadline: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString(),
      });
    const projectId = reqRes.body.project._id;

    const okRev = await request(app)
      .post(`/api/client-portal/projects/${projectId}/revisions`)
      .set('Authorization', `Bearer ${client1.token}`)
      .send({ note: 'Add wind reduction on bike shot' });
    expect(okRev.status).toBe(201);
    expect(okRev.body.project.status).toBe('revision_required');

    const c2Rev = await request(app)
      .post(`/api/client-portal/projects/${projectId}/revisions`)
      .set('Authorization', `Bearer ${client2.token}`)
      .send({ note: 'Sneaky revision' });
    expect(c2Rev.status).toBe(404);
  });
});
