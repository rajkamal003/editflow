// Stores private metadata for uploaded raw media, subtitles, and deliverables.
const mongoose = require('mongoose');

const FILE_KINDS = ['raw', 'subtitle', 'deliverable'];

const mediaFileSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: FILE_KINDS, default: 'raw' },
    originalName: { type: String, required: true, trim: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    storagePath: { type: String, required: true },
    isPrivate: { type: Boolean, default: true },
  },
  { timestamps: true }
);

mediaFileSchema.index({ project: 1, createdAt: -1 });
mediaFileSchema.index({ client: 1, createdAt: -1 });

module.exports = mongoose.model('MediaFile', mediaFileSchema);
module.exports.FILE_KINDS = FILE_KINDS;
