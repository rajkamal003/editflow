// Client portal controllers: submit video requests, view own projects/files, and log revisions.
const Client = require('../models/Client');
const MediaFile = require('../models/MediaFile');
const Notification = require('../models/Notification');
const Project = require('../models/Project');
const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');

const SERVICE_BASE_ESTIMATES = {
  'Wedding Video Editing': 25000,
  'Cinematic Video Editing': 18000,
  'Instagram Reel Editing': 6000,
  'YouTube Video Editing': 10000,
  'Travel Video Editing': 14000,
  'Corporate Video Editing': 22000,
  'Product Advertisement': 20000,
  'Photography Editing': 8000,
  'Event Highlight Editing': 15000,
  'Custom Editing': 12000,
};

const getOrCreateClientProfile = async (user) => {
  let client = await Client.findOne({ accountUser: user._id });
  const primaryAdmin = await User.findOne({ role: 'admin' }).sort({ createdAt: 1 }).select('_id');

  if (!client) {
    client = await Client.create({
      user: primaryAdmin ? primaryAdmin._id : null,
      accountUser: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      company: user.company || '',
      category: 'Client Portal',
    });
  } else if (!client.user && primaryAdmin) {
    client.user = primaryAdmin._id;
    await client.save();
  }

  return { client, adminId: client.user || (primaryAdmin ? primaryAdmin._id : null) };
};

const getMyProjects = asyncHandler(async (req, res) => {
  const clientProfiles = await Client.find({ accountUser: req.user._id }).select('_id name company');
  const clientIds = clientProfiles.map((c) => c._id);

  if (clientIds.length === 0) {
    return res.json({ projects: [], files: [] });
  }

  const [projects, files] = await Promise.all([
    Project.find({ client: { $in: clientIds }, isArchived: { $ne: true } })
      .populate('user', 'name email')
      .populate('client', 'name company')
      .sort({ createdAt: -1 }),
    MediaFile.find({ client: { $in: clientIds } })
      .select('-storagePath -storedName')
      .sort({ createdAt: -1 }),
  ]);

  return res.json({ projects, files });
});

const getMyProjectById = asyncHandler(async (req, res) => {
  const clientIds = await Client.find({ accountUser: req.user._id }).distinct('_id');
  const project = await Project.findOne({
    _id: req.params.id,
    client: { $in: clientIds },
  })
    .populate('user', 'name email')
    .populate('client', 'name email phone company');

  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }

  const files = await MediaFile.find({ project: project._id })
    .select('-storagePath -storedName')
    .sort({ createdAt: -1 });

  return res.json({ project, files });
});

const submitRequest = asyncHandler(async (req, res) => {
  const {
    service,
    title,
    description = '',
    deadline,
    editingSpecs = {},
    subtitleSpecs = {},
    deliverySpecs = {},
  } = req.body;

  const { client, adminId } = await getOrCreateClientProfile(req.user);
  if (!adminId) {
    return res.status(503).json({ message: 'No studio editor is available to assign this request' });
  }

  const estimatedPrice = SERVICE_BASE_ESTIMATES[service] || 12000;

  const project = await Project.create({
    user: adminId,
    client: client._id,
    title: title.trim(),
    description: description.trim(),
    category: service.trim(),
    deadline: new Date(deadline),
    price: estimatedPrice,
    status: 'submitted',
    progress: 10,
    paymentStatus: 'pending',
    editingSpecs: {
      expectedDuration: editingSpecs.expectedDuration || '',
      format: editingSpecs.format || '',
      resolution: editingSpecs.resolution || '',
      aspectRatio: editingSpecs.aspectRatio || '',
      style: editingSpecs.style || '',
      musicPreference: editingSpecs.musicPreference || '',
      referenceUrl: editingSpecs.referenceUrl || '',
      specialInstructions: editingSpecs.specialInstructions || '',
    },
    subtitleSpecs: {
      needed: Boolean(subtitleSpecs.needed),
      language: subtitleSpecs.language || '',
      captionLanguage: subtitleSpecs.captionLanguage || '',
      style: subtitleSpecs.style || '',
      position: subtitleSpecs.position || '',
      font: subtitleSpecs.font || '',
      color: subtitleSpecs.color || '',
      deliveryType: subtitleSpecs.deliveryType || '',
      animatedCaptions: Boolean(subtitleSpecs.animatedCaptions),
      socialCaptions: Boolean(subtitleSpecs.socialCaptions),
      notes: subtitleSpecs.notes || '',
    },
    deliverySpecs: {
      requiredDate: deliverySpecs.requiredDate ? new Date(deliverySpecs.requiredDate) : new Date(deadline),
      aspectRatio: deliverySpecs.aspectRatio || editingSpecs.aspectRatio || '',
      outputFormat: deliverySpecs.outputFormat || '',
      versionsCount: Number(deliverySpecs.versionsCount) || 1,
      platform: deliverySpecs.platform || '',
    },
  });

  client.lastInteractionAt = new Date();
  await client.save();

  await Notification.create({
    recipient: adminId,
    type: 'new_editing_request',
    title: 'New editing request',
    message: `${req.user.name} submitted "${project.title}" (${project.category}).`,
    link: `/projects/${project._id}`,
  });

  await project.populate('client', 'name email company');
  return res.status(201).json({ project });
});

const requestRevision = asyncHandler(async (req, res) => {
  const clientIds = await Client.find({ accountUser: req.user._id }).distinct('_id');
  const project = await Project.findOne({
    _id: req.params.id,
    client: { $in: clientIds },
  });

  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }

  project.revisions.push({ note: req.body.note.trim() });
  if (project.status !== 'paid' && project.status !== 'completed') {
    project.status = 'revision_required';
  }
  await project.save();

  if (project.user) {
    await Notification.create({
      recipient: project.user,
      type: 'revision_requested',
      title: 'Client requested revisions',
      message: `${req.user.name} requested a revision on "${project.title}".`,
      link: `/projects/${project._id}`,
    });
  }

  await project.populate('client', 'name email company');
  return res.status(201).json({ project });
});

module.exports = {
  getMyProjects,
  getMyProjectById,
  submitRequest,
  requestRevision,
  SERVICE_BASE_ESTIMATES,
};
