// CRUD controllers for calendar activities scoped to the signed-in admin editor.
const Activity = require('../models/Activity');
const Client = require('../models/Client');
const Project = require('../models/Project');
const asyncHandler = require('../middleware/asyncHandler');

const pickActivityFields = (body) => {
  const allowed = ['title', 'category', 'date', 'endDate', 'client', 'project', 'notes', 'completed'];
  const data = {};
  for (const key of allowed) {
    if (body[key] !== undefined) data[key] = body[key];
  }
  return data;
};

const getActivities = asyncHandler(async (req, res) => {
  const activities = await Activity.find({ user: req.user._id })
    .populate('client', 'name')
    .populate('project', 'title status')
    .sort({ date: 1 });

  res.json({ activities });
});

const createActivity = asyncHandler(async (req, res) => {
  const data = pickActivityFields(req.body);

  if (data.client) {
    const owned = await Client.exists({ _id: data.client, user: req.user._id });
    if (!owned) return res.status(404).json({ message: 'Client not found' });
  } else {
    data.client = null;
  }

  if (data.project) {
    const ownedProj = await Project.exists({ _id: data.project, user: req.user._id });
    if (!ownedProj) return res.status(404).json({ message: 'Project not found' });
  } else {
    data.project = null;
  }

  const activity = await Activity.create({ ...data, user: req.user._id });
  await activity.populate('client', 'name');
  await activity.populate('project', 'title status');

  return res.status(201).json({ activity });
});

const updateActivity = asyncHandler(async (req, res) => {
  const activity = await Activity.findOne({ _id: req.params.id, user: req.user._id });
  if (!activity) {
    return res.status(404).json({ message: 'Activity not found' });
  }

  const updates = pickActivityFields(req.body);
  if (updates.client) {
    const owned = await Client.exists({ _id: updates.client, user: req.user._id });
    if (!owned) return res.status(404).json({ message: 'Client not found' });
  }
  if (updates.project) {
    const ownedProj = await Project.exists({ _id: updates.project, user: req.user._id });
    if (!ownedProj) return res.status(404).json({ message: 'Project not found' });
  }

  Object.assign(activity, updates);
  await activity.save();
  await activity.populate('client', 'name');
  await activity.populate('project', 'title status');

  return res.json({ activity });
});

const deleteActivity = asyncHandler(async (req, res) => {
  const activity = await Activity.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!activity) {
    return res.status(404).json({ message: 'Activity not found' });
  }
  return res.json({ message: 'Activity deleted' });
});

module.exports = { getActivities, createActivity, updateActivity, deleteActivity };
