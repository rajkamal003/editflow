// CRUD controllers for projects and their embedded revisions, scoped to req.user._id.
const Client = require('../models/Client');
const Notification = require('../models/Notification');
const Project = require('../models/Project');
const asyncHandler = require('../middleware/asyncHandler');

const pickProjectFields = (body) => {
  const allowed = [
    'client',
    'title',
    'description',
    'category',
    'startDate',
    'deadline',
    'price',
    'status',
    'progress',
    'paymentStatus',
    'editingSpecs',
    'subtitleSpecs',
    'deliverySpecs',
    'isArchived',
  ];
  const data = {};
  for (const key of allowed) {
    if (body[key] !== undefined) data[key] = body[key];
  }
  return data;
};

const verifyOwnedClient = async (clientId, userId) => {
  return Client.findOne({ _id: clientId, user: userId });
};

const getProjects = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.status) {
    filter.status = req.query.status;
  }

  const projects = await Project.find(filter)
    .populate('client', 'name email')
    .sort({ deadline: 1 });

  res.json({ projects });
});

const createProject = asyncHandler(async (req, res) => {
  const data = pickProjectFields(req.body);
  const ownedClient = await verifyOwnedClient(data.client, req.user._id);
  if (!ownedClient) {
    return res.status(404).json({ message: 'Client not found' });
  }

  const project = await Project.create({ ...data, user: req.user._id });
  await project.populate('client', 'name email');

  return res.status(201).json({ project });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.id,
    user: req.user._id,
  }).populate('client', 'name email');

  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }
  return res.json({ project });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }

  const updates = pickProjectFields(req.body);
  if (updates.client) {
    const ownedClient = await verifyOwnedClient(updates.client, req.user._id);
    if (!ownedClient) {
      return res.status(404).json({ message: 'Client not found' });
    }
  }

  const previousStatus = project.status;
  Object.assign(project, updates);
  await project.save();
  await project.populate('client', 'name email accountUser');

  if (updates.status && updates.status !== previousStatus && project.client?.accountUser) {
    await Notification.create({
      recipient: project.client.accountUser,
      type: 'project_updated',
      title: 'Project status updated',
      message: `"${project.title}" moved from ${previousStatus} to ${project.status}.`,
      link: `/portal/projects/${project._id}`,
    });
  }

  return res.json({ project });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }
  return res.json({ message: 'Project deleted' });
});

const addRevision = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }

  project.revisions.push({ note: req.body.note });
  await project.save();
  await project.populate('client', 'name email');

  return res.status(201).json({ project });
});

const deleteRevision = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }

  const revision = project.revisions.id(req.params.revisionId);
  if (!revision) {
    return res.status(404).json({ message: 'Revision not found' });
  }

  revision.deleteOne();
  await project.save();
  await project.populate('client', 'name email');

  return res.json({ project });
});

module.exports = {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  addRevision,
  deleteRevision,
};
