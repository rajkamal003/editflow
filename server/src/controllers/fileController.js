// Handles private file uploads, listing, authorized streaming downloads, and deletion.
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Client = require('../models/Client');
const MediaFile = require('../models/MediaFile');
const Notification = require('../models/Notification');
const Project = require('../models/Project');
const asyncHandler = require('../middleware/asyncHandler');
const { FILE_KINDS } = require('../models/MediaFile');
const { getUploadDir } = require('../middleware/upload');

const removeDiskFiles = (files = []) => {
  for (const file of files) {
    if (file.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
  }
};

const formatFile = (doc) => ({
  _id: doc._id,
  project: doc.project,
  client: doc.client,
  uploadedBy: doc.uploadedBy,
  kind: doc.kind,
  originalName: doc.originalName,
  mimeType: doc.mimeType,
  sizeBytes: doc.sizeBytes,
  isPrivate: doc.isPrivate,
  createdAt: doc.createdAt,
});

const canAccessProject = async (project, user) => {
  if (!project || !user) return false;
  if (user.role === 'admin') {
    return String(project.user) === String(user._id);
  }
  if (user.role === 'client') {
    return Boolean(await Client.exists({ _id: project.client, accountUser: user._id }));
  }
  return false;
};

const uploadFiles = asyncHandler(async (req, res) => {
  const { projectId, kind = 'raw' } = req.body;

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ message: 'Please attach at least one file' });
  }

  if (!projectId || !mongoose.isValidObjectId(projectId)) {
    removeDiskFiles(req.files);
    return res.status(400).json({ message: 'Valid projectId is required' });
  }

  if (!FILE_KINDS.includes(kind)) {
    removeDiskFiles(req.files);
    return res.status(400).json({ message: `kind must be one of: ${FILE_KINDS.join(', ')}` });
  }

  if (kind === 'deliverable' && req.user.role !== 'admin') {
    removeDiskFiles(req.files);
    return res.status(403).json({ message: 'Only editors can upload final deliverables' });
  }

  const project = await Project.findById(projectId);
  if (!project) {
    removeDiskFiles(req.files);
    return res.status(404).json({ message: 'Project not found' });
  }

  if (!(await canAccessProject(project, req.user))) {
    removeDiskFiles(req.files);
    return res.status(403).json({ message: 'Not authorized to upload to this project' });
  }

  const docs = await MediaFile.insertMany(
    req.files.map((file) => ({
      project: project._id,
      client: project.client,
      uploadedBy: req.user._id,
      kind,
      originalName: file.originalname,
      storedName: file.filename,
      mimeType: file.mimetype || 'application/octet-stream',
      sizeBytes: file.size,
      storagePath: file.filename,
      isPrivate: true,
    }))
  );

  // Notify the opposite party when new media arrives.
  if (req.user.role === 'client' && project.user) {
    await Notification.create({
      recipient: project.user,
      type: 'raw_media_uploaded',
      title: 'Raw media uploaded',
      message: `${req.user.name} uploaded ${docs.length} file(s) to "${project.title}".`,
      link: `/projects/${project._id}`,
    });
  } else if (req.user.role === 'admin' && kind === 'deliverable') {
    const clientDoc = await Client.findById(project.client).select('accountUser');
    if (clientDoc?.accountUser) {
      await Notification.create({
        recipient: clientDoc.accountUser,
        type: 'deliverable_uploaded',
        title: 'Final video ready',
        message: `Your deliverable for "${project.title}" has been uploaded.`,
        link: `/portal/projects/${project._id}`,
      });
    }
  }

  return res.status(201).json({ files: docs.map(formatFile) });
});

const getProjectFiles = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.projectId);
  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }

  if (!(await canAccessProject(project, req.user))) {
    return res.status(403).json({ message: 'Not authorized to view files for this project' });
  }

  const files = await MediaFile.find({ project: project._id }).sort({ createdAt: -1 });
  return res.json({ files: files.map(formatFile) });
});

const downloadFile = asyncHandler(async (req, res) => {
  const media = await MediaFile.findById(req.params.id);
  if (!media) {
    return res.status(404).json({ message: 'File not found' });
  }

  const project = await Project.findById(media.project);
  if (!(await canAccessProject(project, req.user))) {
    return res.status(403).json({ message: 'Not authorized to download this file' });
  }

  const absPath = path.join(getUploadDir(), media.storedName);
  if (!fs.existsSync(absPath)) {
    return res.status(404).json({ message: 'File no longer exists on server storage' });
  }

  return res.download(absPath, media.originalName);
});

const deleteFile = asyncHandler(async (req, res) => {
  const media = await MediaFile.findById(req.params.id);
  if (!media) {
    return res.status(404).json({ message: 'File not found' });
  }

  const project = await Project.findById(media.project);
  const allowed =
    (await canAccessProject(project, req.user)) &&
    (req.user.role === 'admin' || String(media.uploadedBy) === String(req.user._id));

  if (!allowed) {
    return res.status(403).json({ message: 'Not authorized to delete this file' });
  }

  const absPath = path.join(getUploadDir(), media.storedName);
  if (fs.existsSync(absPath)) {
    fs.unlinkSync(absPath);
  }
  await media.deleteOne();

  return res.json({ message: 'File deleted' });
});

module.exports = { uploadFiles, getProjectFiles, downloadFile, deleteFile };
