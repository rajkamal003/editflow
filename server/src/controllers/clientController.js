// CRUD controllers for clients, billing summaries, full client history timeline, and ownership scoping.
const Appointment = require('../models/Appointment');
const Client = require('../models/Client');
const MediaFile = require('../models/MediaFile');
const Payment = require('../models/Payment');
const Project = require('../models/Project');
const asyncHandler = require('../middleware/asyncHandler');

const pickClientFields = (body) => {
  const allowed = [
    'name',
    'email',
    'phone',
    'company',
    'category',
    'notes',
    'status',
    'rating',
    'feedback',
    'isArchived',
  ];
  const data = {};
  for (const key of allowed) {
    if (body[key] !== undefined) data[key] = body[key];
  }
  return data;
};

const summarizeProjects = (projects) => {
  let totalBilled = 0;
  let totalPaid = 0;

  for (const proj of projects) {
    totalBilled += proj.price;
    if (proj.status === 'paid') {
      totalPaid += proj.price;
    }
  }

  return {
    totalBilled,
    totalPaid,
    outstanding: totalBilled - totalPaid,
    projectCount: projects.length,
  };
};

const getClients = asyncHandler(async (req, res) => {
  const [clients, projects] = await Promise.all([
    Client.find({ user: req.user._id }).sort({ createdAt: -1 }),
    Project.find({ user: req.user._id }).select('client price status'),
  ]);

  const byClient = new Map();
  for (const proj of projects) {
    const key = String(proj.client);
    if (!byClient.has(key)) byClient.set(key, []);
    byClient.get(key).push(proj);
  }

  const enriched = clients.map((client) => ({
    ...client.toObject(),
    summary: summarizeProjects(byClient.get(String(client._id)) || []),
  }));

  res.json({ clients: enriched });
});

const createClient = asyncHandler(async (req, res) => {
  const client = await Client.create({
    ...pickClientFields(req.body),
    user: req.user._id,
  });
  res.status(201).json({ client });
});

const getClientById = asyncHandler(async (req, res) => {
  const client = await Client.findOne({ _id: req.params.id, user: req.user._id });
  if (!client) {
    return res.status(404).json({ message: 'Client not found' });
  }

  const [projects, payments, appointments, files] = await Promise.all([
    Project.find({ user: req.user._id, client: client._id }).sort({ createdAt: -1 }),
    Payment.find({ user: req.user._id, client: client._id })
      .populate('project', 'title projectCode')
      .sort({ createdAt: -1 }),
    Appointment.find({ adminUser: req.user._id, client: client._id })
      .populate('project', 'title')
      .sort({ startTime: -1 }),
    MediaFile.find({ client: client._id })
      .populate('project', 'title')
      .sort({ createdAt: -1 }),
  ]);

  const timeline = [];
  for (const proj of projects) {
    timeline.push({
      id: `proj-${proj._id}`,
      kind: 'project',
      date: proj.createdAt,
      title: `Project submitted: ${proj.title}`,
      detail: `${proj.category || 'General'} · ₹${proj.price} · ${proj.status}`,
      link: `/projects/${proj._id}`,
    });
    for (const rev of proj.revisions || []) {
      timeline.push({
        id: `rev-${rev._id}`,
        kind: 'revision',
        date: rev.requestedAt || proj.updatedAt,
        title: `Revision logged on ${proj.title}`,
        detail: rev.note,
        link: `/projects/${proj._id}`,
      });
    }
  }
  for (const pay of payments) {
    timeline.push({
      id: `pay-${pay._id}`,
      kind: 'payment',
      date: pay.paidAt || pay.createdAt,
      title: `Payment (${pay.status}): ₹${pay.amount}`,
      detail: `${pay.method.toUpperCase()} · ${pay.invoiceNumber}`,
      link: '/payments',
    });
  }
  for (const appt of appointments) {
    timeline.push({
      id: `appt-${appt._id}`,
      kind: 'appointment',
      date: appt.startTime,
      title: `${appt.type} (${appt.status})`,
      detail: appt.clientNotes || appt.meetingType,
      link: '/appointments',
    });
  }
  for (const file of files) {
    timeline.push({
      id: `file-${file._id}`,
      kind: 'file',
      date: file.createdAt,
      title: `Uploaded ${file.kind}: ${file.originalName}`,
      detail: file.project?.title || 'Project media',
      link: file.project?._id ? `/projects/${file.project._id}` : null,
    });
  }

  timeline.sort((a, b) => new Date(b.date) - new Date(a.date));

  return res.json({
    client,
    summary: summarizeProjects(projects),
    projects,
    payments,
    appointments,
    files,
    timeline,
  });
});

const updateClient = asyncHandler(async (req, res) => {
  const updates = pickClientFields(req.body);
  const client = await Client.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    updates,
    { new: true, runValidators: true }
  );

  if (!client) {
    return res.status(404).json({ message: 'Client not found' });
  }
  return res.json({ client });
});

const deleteClient = asyncHandler(async (req, res) => {
  const client = await Client.findOne({ _id: req.params.id, user: req.user._id });
  if (!client) {
    return res.status(404).json({ message: 'Client not found' });
  }

  // Block deletion if this client still owns any projects.
  const hasProjects = await Project.exists({ client: client._id, user: req.user._id });
  if (hasProjects) {
    return res.status(409).json({
      message: 'Cannot delete a client that still has projects',
    });
  }

  await client.deleteOne();
  return res.json({ message: 'Client deleted' });
});

module.exports = {
  getClients,
  createClient,
  getClientById,
  updateClient,
  deleteClient,
};
