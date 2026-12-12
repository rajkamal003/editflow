// Handles availability config, open slot generation, appointment booking, and conflict checks.
const Activity = require('../models/Activity');
const Appointment = require('../models/Appointment');
const Availability = require('../models/Availability');
const Client = require('../models/Client');
const Notification = require('../models/Notification');
const Project = require('../models/Project');
const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');

const DEFAULT_AVAILABILITY = {
  timezone: 'Asia/Kolkata',
  slotDurationMinutes: 30,
  workingDays: [1, 2, 3, 4, 5, 6],
  startHour: 10,
  endHour: 19,
  blockedDates: [],
};

const pad2 = (n) => String(n).padStart(2, '0');

// Converts a UTC Date into YYYY-MM-DD in IST (+05:30) for consistent slot grouping.
const toIstDateStr = (date) => {
  const ist = new Date(date.getTime() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${pad2(ist.getUTCMonth() + 1)}-${pad2(ist.getUTCDate())}`;
};

const toIstMinutes = (date) => {
  const ist = new Date(date.getTime() + 330 * 60 * 1000);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
};

const resolveAdminAndAvailability = async (reqUser) => {
  let adminUser = reqUser;
  if (reqUser.role !== 'admin') {
    const client = await Client.findOne({ accountUser: reqUser._id }).select('user');
    if (client?.user) {
      adminUser = await User.findById(client.user).select('_id name email role');
    } else {
      adminUser = await User.findOne({ role: 'admin' }).sort({ createdAt: 1 }).select('_id name email role');
    }
  }

  if (!adminUser) return { adminUser: null, availability: DEFAULT_AVAILABILITY };

  const saved = await Availability.findOne({ adminUser: adminUser._id });
  return {
    adminUser,
    availability: saved ? saved.toObject() : { ...DEFAULT_AVAILABILITY, adminUser: adminUser._id },
  };
};

const sanitizeForClient = (appt) => {
  const obj = typeof appt.toObject === 'function' ? appt.toObject() : { ...appt };
  delete obj.adminNotes;
  return obj;
};

const getAvailability = asyncHandler(async (req, res) => {
  const { availability } = await resolveAdminAndAvailability(req.user);
  res.json({ availability });
});

const updateAvailability = asyncHandler(async (req, res) => {
  const updates = {};
  const allowed = ['timezone', 'slotDurationMinutes', 'workingDays', 'startHour', 'endHour', 'blockedDates'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  if (
    updates.startHour !== undefined &&
    updates.endHour !== undefined &&
    Number(updates.endHour) <= Number(updates.startHour)
  ) {
    return res.status(400).json({ message: 'End hour must be after start hour' });
  }

  const availability = await Availability.findOneAndUpdate(
    { adminUser: req.user._id },
    { ...DEFAULT_AVAILABILITY, ...updates, adminUser: req.user._id },
    { new: true, upsert: true, runValidators: true }
  );

  return res.json({ availability });
});

const getAvailableSlots = asyncHandler(async (req, res) => {
  const dateStr = req.query.date;
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return res.status(400).json({ message: 'date query parameter (YYYY-MM-DD) is required' });
  }

  const { adminUser, availability } = await resolveAdminAndAvailability(req.user);
  if (!adminUser) {
    return res.json({ slots: [], availability });
  }

  const probe = new Date(`${dateStr}T12:00:00+05:30`);
  const dayOfWeek = new Date(probe.getTime() + 330 * 60 * 1000).getUTCDay();

  if (
    !availability.workingDays.includes(dayOfWeek) ||
    (availability.blockedDates || []).includes(dateStr)
  ) {
    return res.json({ slots: [], availability });
  }

  const dayStart = new Date(`${dateStr}T00:00:00+05:30`);
  const dayEnd = new Date(`${dateStr}T23:59:59+05:30`);

  const booked = await Appointment.find({
    adminUser: adminUser._id,
    status: { $ne: 'cancelled' },
    startTime: { $lt: dayEnd },
    endTime: { $gt: dayStart },
  }).select('startTime endTime');

  const duration = Number(availability.slotDurationMinutes) || 30;
  const now = new Date();
  const slots = [];

  for (let mins = availability.startHour * 60; mins + duration <= availability.endHour * 60; mins += duration) {
    const hh = pad2(Math.floor(mins / 60));
    const mm = pad2(mins % 60);
    const slotStart = new Date(`${dateStr}T${hh}:${mm}:00+05:30`);
    const slotEnd = new Date(slotStart.getTime() + duration * 60 * 1000);

    if (slotStart <= now) continue;

    const overlaps = booked.some((b) => b.startTime < slotEnd && b.endTime > slotStart);
    if (!overlaps) {
      slots.push({
        startTime: slotStart.toISOString(),
        endTime: slotEnd.toISOString(),
        label: `${hh}:${mm} IST`,
      });
    }
  }

  return res.json({ slots, availability });
});

const getAppointments = asyncHandler(async (req, res) => {
  if (req.user.role === 'admin') {
    const appointments = await Appointment.find({ adminUser: req.user._id })
      .populate('client', 'name email phone company')
      .populate('project', 'title status')
      .sort({ startTime: 1 });
    return res.json({ appointments });
  }

  const clientIds = await Client.find({ accountUser: req.user._id }).distinct('_id');
  const appointments = await Appointment.find({ client: { $in: clientIds } })
    .populate('project', 'title status')
    .sort({ startTime: 1 });

  return res.json({ appointments: appointments.map(sanitizeForClient) });
});

const createAppointment = asyncHandler(async (req, res) => {
  const {
    type,
    meetingType = 'Online Video Call',
    startTime,
    project: projectId,
    contactName,
    contactEmail,
    contactPhone,
    clientNotes = '',
    client: requestedClientId,
  } = req.body;

  const { adminUser, availability } = await resolveAdminAndAvailability(req.user);
  if (!adminUser) {
    return res.status(503).json({ message: 'No studio editor is available for appointments' });
  }

  // Resolve client profile safely by role.
  let clientDoc = null;
  if (req.user.role === 'client') {
    clientDoc = await Client.findOne({ accountUser: req.user._id });
    if (!clientDoc) {
      clientDoc = await Client.create({
        user: adminUser._id,
        accountUser: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone || '',
      });
    }
  } else {
    clientDoc = await Client.findOne({ _id: requestedClientId, user: req.user._id });
    if (!clientDoc) {
      return res.status(404).json({ message: 'Client not found' });
    }
  }

  if (projectId) {
    const validProject = await Project.exists({ _id: projectId, client: clientDoc._id });
    if (!validProject) {
      return res.status(404).json({ message: 'Project not found for this client' });
    }
  }

  const start = new Date(startTime);
  if (Number.isNaN(start.getTime()) || start <= new Date()) {
    return res.status(400).json({ message: 'Appointment time must be in the future' });
  }

  const duration = Number(availability.slotDurationMinutes) || 30;
  const end = new Date(start.getTime() + duration * 60 * 1000);

  // Verify chosen time falls within configured working days, non-blocked dates, and hours.
  const dateStr = toIstDateStr(start);
  const istDay = new Date(start.getTime() + 330 * 60 * 1000).getUTCDay();
  const startMins = toIstMinutes(start);
  const endMins = startMins + duration;

  if (
    !availability.workingDays.includes(istDay) ||
    (availability.blockedDates || []).includes(dateStr) ||
    startMins < availability.startHour * 60 ||
    endMins > availability.endHour * 60
  ) {
    return res.status(400).json({ message: 'Selected slot is outside studio availability' });
  }

  // Prevent double booking across active appointments.
  const conflict = await Appointment.exists({
    adminUser: adminUser._id,
    status: { $ne: 'cancelled' },
    startTime: { $lt: end },
    endTime: { $gt: start },
  });

  if (conflict) {
    return res.status(409).json({ message: 'This time slot is already booked. Please pick another.' });
  }

  const appointment = await Appointment.create({
    adminUser: adminUser._id,
    client: clientDoc._id,
    clientUser: clientDoc.accountUser || (req.user.role === 'client' ? req.user._id : null),
    project: projectId || null,
    type,
    meetingType,
    startTime: start,
    endTime: end,
    timezone: availability.timezone || 'Asia/Kolkata',
    durationMinutes: duration,
    status: req.user.role === 'admin' ? 'confirmed' : 'pending',
    contactName: (contactName || clientDoc.name).trim(),
    contactEmail: (contactEmail || clientDoc.email || req.user.email || '').trim(),
    contactPhone: (contactPhone || clientDoc.phone || '').trim(),
    clientNotes: String(clientNotes).trim(),
  });

  await Activity.create({
    user: adminUser._id,
    client: clientDoc._id,
    project: projectId || null,
    title: `${type}: ${appointment.contactName}`,
    category: 'appointment',
    date: start,
    endDate: end,
    notes: appointment.clientNotes,
  });

  if (req.user.role === 'client') {
    await Notification.create({
      recipient: adminUser._id,
      type: 'appointment_booked',
      title: 'New editing appointment booked',
      message: `${appointment.contactName} requested "${type}" on ${dateStr}.`,
      link: '/appointments',
    });
  }

  await appointment.populate('client', 'name email phone company');
  await appointment.populate('project', 'title status');

  return res.status(201).json({
    appointment: req.user.role === 'client' ? sanitizeForClient(appointment) : appointment,
  });
});

const updateAppointment = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) {
    return res.status(404).json({ message: 'Appointment not found' });
  }

  if (req.user.role === 'client') {
    const ownsClient = await Client.exists({ _id: appointment.client, accountUser: req.user._id });
    if (!ownsClient) {
      return res.status(403).json({ message: 'Not authorized to update this appointment' });
    }
    if (req.body.status !== 'cancelled') {
      return res.status(403).json({ message: 'Clients can only cancel their own appointments' });
    }
    appointment.status = 'cancelled';
    await appointment.save();
    return res.json({ appointment: sanitizeForClient(appointment) });
  }

  if (String(appointment.adminUser) !== String(req.user._id)) {
    return res.status(404).json({ message: 'Appointment not found' });
  }

  if (req.body.startTime) {
    const nextStart = new Date(req.body.startTime);
    if (Number.isNaN(nextStart.getTime()) || nextStart <= new Date()) {
      return res.status(400).json({ message: 'Rescheduled time must be in the future' });
    }
    const nextEnd = new Date(nextStart.getTime() + appointment.durationMinutes * 60 * 1000);
    const conflict = await Appointment.exists({
      _id: { $ne: appointment._id },
      adminUser: req.user._id,
      status: { $ne: 'cancelled' },
      startTime: { $lt: nextEnd },
      endTime: { $gt: nextStart },
    });
    if (conflict) {
      return res.status(409).json({ message: 'Cannot reschedule: target slot is already booked' });
    }
    appointment.startTime = nextStart;
    appointment.endTime = nextEnd;
    if (!req.body.status) {
      appointment.status = 'rescheduled';
    }
  }

  if (req.body.status !== undefined) appointment.status = req.body.status;
  if (req.body.meetingLink !== undefined) appointment.meetingLink = String(req.body.meetingLink).trim();
  if (req.body.adminNotes !== undefined) appointment.adminNotes = String(req.body.adminNotes).trim();

  await appointment.save();

  if (appointment.clientUser) {
    await Notification.create({
      recipient: appointment.clientUser,
      type: 'appointment_updated',
      title: `Appointment ${appointment.status}`,
      message: `Your "${appointment.type}" session is now ${appointment.status}.`,
      link: '/book-session',
    });
  }

  await appointment.populate('client', 'name email phone company');
  await appointment.populate('project', 'title status');
  return res.json({ appointment });
});

module.exports = {
  getAvailability,
  updateAvailability,
  getAvailableSlots,
  getAppointments,
  createAppointment,
  updateAppointment,
};
