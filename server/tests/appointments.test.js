// Integration tests for availability, double-booking prevention, appointment RBAC, and activities.
const {
  app,
  request,
  connectTestDB,
  clearTestDB,
  closeTestDB,
  registerUser,
  registerClientUser,
  createClient,
} = require('./setup');

// Pick a future Monday-Saturday date (skip Sunday) in YYYY-MM-DD format.
const nextWorkingDateStr = (offsetDays = 2) => {
  const d = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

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

describe('Appointments, Availability & Activities API', () => {
  test('generates open slots, blocks double booking with 409, and respects blocked dates', async () => {
    const admin = await registerUser({ email: 'admin@example.com' });
    const client1 = await registerClientUser({ email: 'c1@example.com' });
    const client2 = await registerClientUser({ email: 'c2@example.com' });

    const targetDate = nextWorkingDateStr(3);
    const blockedDate = nextWorkingDateStr(5);

    // Client cannot update studio availability
    const clientAvail = await request(app)
      .put('/api/appointments/availability')
      .set('Authorization', `Bearer ${client1.token}`)
      .send({ startHour: 9, endHour: 17 });
    expect(clientAvail.status).toBe(403);

    // Admin sets availability and blocks one future date
    const adminAvail = await request(app)
      .put('/api/appointments/availability')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        workingDays: [0, 1, 2, 3, 4, 5, 6],
        startHour: 10,
        endHour: 13,
        slotDurationMinutes: 30,
        blockedDates: [blockedDate],
      });
    expect(adminAvail.status).toBe(200);

    // Blocked date has zero slots
    const blockedSlots = await request(app)
      .get(`/api/appointments/slots?date=${blockedDate}`)
      .set('Authorization', `Bearer ${client1.token}`);
    expect(blockedSlots.status).toBe(200);
    expect(blockedSlots.body.slots).toHaveLength(0);

    // Open date returns slots
    const slotsRes = await request(app)
      .get(`/api/appointments/slots?date=${targetDate}`)
      .set('Authorization', `Bearer ${client1.token}`);
    expect(slotsRes.status).toBe(200);
    expect(slotsRes.body.slots.length).toBeGreaterThan(0);

    const chosenSlot = slotsRes.body.slots[0].startTime;

    // Client 1 books chosen slot
    const book1 = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${client1.token}`)
      .send({
        type: 'Video Editing Consultation',
        startTime: chosenSlot,
        contactName: 'Client One',
        clientNotes: 'Need 4K wedding highlight edit',
      });
    expect(book1.status).toBe(201);
    expect(book1.body.appointment.status).toBe('pending');
    expect(book1.body.appointment.adminNotes).toBeUndefined();

    // Client 2 attempting same slot gets 409 conflict
    const book2 = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${client2.token}`)
      .send({
        type: 'General Consultation',
        startTime: chosenSlot,
        contactName: 'Client Two',
      });
    expect(book2.status).toBe(409);

    // Slots list no longer contains the booked slot
    const afterSlots = await request(app)
      .get(`/api/appointments/slots?date=${targetDate}`)
      .set('Authorization', `Bearer ${client2.token}`);
    expect(afterSlots.body.slots.some((s) => s.startTime === chosenSlot)).toBe(false);
  });

  test('enforces appointment RBAC and allows admin confirm/reschedule with conflict check', async () => {
    const admin = await registerUser({ email: 'admin@example.com' });
    const client1 = await registerClientUser({ email: 'c1@example.com' });
    const client2 = await registerClientUser({ email: 'c2@example.com' });

    const d = nextWorkingDateStr(4);
    await request(app)
      .put('/api/appointments/availability')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ workingDays: [0, 1, 2, 3, 4, 5, 6], startHour: 10, endHour: 14 });

    const slotsRes = await request(app)
      .get(`/api/appointments/slots?date=${d}`)
      .set('Authorization', `Bearer ${client1.token}`);

    const slotA = slotsRes.body.slots[0].startTime;
    const slotB = slotsRes.body.slots[1].startTime;

    const a1 = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${client1.token}`)
      .send({ type: 'Project Discussion', startTime: slotA, contactName: 'C1' });
    const a2 = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${client2.token}`)
      .send({ type: 'Project Discussion', startTime: slotB, contactName: 'C2' });

    // Client 2 cannot cancel Client 1's appointment
    const badCancel = await request(app)
      .patch(`/api/appointments/${a1.body.appointment._id}`)
      .set('Authorization', `Bearer ${client2.token}`)
      .send({ status: 'cancelled' });
    expect(badCancel.status).toBe(403);

    // Client 1 cannot confirm their own appointment
    const badConfirm = await request(app)
      .patch(`/api/appointments/${a1.body.appointment._id}`)
      .set('Authorization', `Bearer ${client1.token}`)
      .send({ status: 'confirmed' });
    expect(badConfirm.status).toBe(403);

    // Admin cannot reschedule a1 onto slotB while a2 is active -> 409
    const conflictResched = await request(app)
      .patch(`/api/appointments/${a1.body.appointment._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ startTime: slotB });
    expect(conflictResched.status).toBe(409);

    // Admin confirms a1 with meetingLink & private adminNotes (stripped from client GET)
    const confirmRes = await request(app)
      .patch(`/api/appointments/${a1.body.appointment._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        status: 'confirmed',
        meetingLink: 'https://meet.example.com/editflow-123',
        adminNotes: 'Internal studio prep note',
      });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.appointment.status).toBe('confirmed');

    const c1List = await request(app)
      .get('/api/appointments')
      .set('Authorization', `Bearer ${client1.token}`);
    expect(c1List.status).toBe(200);
    expect(c1List.body.appointments).toHaveLength(1);
    expect(c1List.body.appointments[0].meetingLink).toBe('https://meet.example.com/editflow-123');
    expect(c1List.body.appointments[0].adminNotes).toBeUndefined();
  });

  test('supports admin CRUD for calendar activities with isolation', async () => {
    const admin1 = await registerUser({ email: 'a1@example.com' });
    const admin2 = await registerUser({ email: 'a2@example.com' });
    const clientUser = await registerClientUser({ email: 'c1@example.com' });
    const { client } = await createClient(admin1.token);

    // Client role is blocked from admin activities endpoint
    const clientBlock = await request(app)
      .get('/api/activities')
      .set('Authorization', `Bearer ${clientUser.token}`);
    expect(clientBlock.status).toBe(403);

    const created = await request(app)
      .post('/api/activities')
      .set('Authorization', `Bearer ${admin1.token}`)
      .send({
        title: 'Payment reminder',
        category: 'payment_reminder',
        date: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
        client: client._id,
      });
    expect(created.status).toBe(201);
    const id = created.body.activity._id;

    // Second admin cannot update or delete first admin's activity
    const otherDel = await request(app)
      .delete(`/api/activities/${id}`)
      .set('Authorization', `Bearer ${admin2.token}`);
    expect(otherDel.status).toBe(404);

    const upd = await request(app)
      .put(`/api/activities/${id}`)
      .set('Authorization', `Bearer ${admin1.token}`)
      .send({ completed: true });
    expect(upd.status).toBe(200);
    expect(upd.body.activity.completed).toBe(true);

    const del = await request(app)
      .delete(`/api/activities/${id}`)
      .set('Authorization', `Bearer ${admin1.token}`);
    expect(del.status).toBe(200);
  });
});
