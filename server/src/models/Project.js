// Editing project with workflow status, requirements, payment summary, and embedded revisions.
const mongoose = require('mongoose');

const STATUSES = [
  'submitted',
  'awaiting_confirmation',
  'confirmed',
  'payment_pending',
  'editing',
  'review',
  'in_review',
  'revision_required',
  'approved',
  'delivered',
  'paid',
  'completed',
];

const PAYMENT_STATUSES = [
  'pending',
  'processing',
  'successful',
  'partially_paid',
  'failed',
  'refunded',
];

const revisionSchema = new mongoose.Schema(
  {
    note: { type: String, required: true, trim: true },
    requestedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    projectCode: { type: String, trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    category: { type: String, trim: true, default: 'General' },
    thumbnailUrl: { type: String, trim: true, default: '' },
    startDate: { type: Date, default: Date.now },
    deadline: { type: Date, required: true },
    price: { type: Number, required: true, min: 0 },
    status: { type: String, enum: STATUSES, default: 'editing' },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'pending' },
    paidAt: { type: Date, default: null },
    editingSpecs: {
      expectedDuration: { type: String, trim: true, default: '' },
      format: { type: String, trim: true, default: '' },
      resolution: { type: String, trim: true, default: '' },
      aspectRatio: { type: String, trim: true, default: '' },
      style: { type: String, trim: true, default: '' },
      musicPreference: { type: String, trim: true, default: '' },
      referenceUrl: { type: String, trim: true, default: '' },
      specialInstructions: { type: String, trim: true, default: '' },
    },
    subtitleSpecs: {
      needed: { type: Boolean, default: false },
      language: { type: String, trim: true, default: '' },
      captionLanguage: { type: String, trim: true, default: '' },
      style: { type: String, trim: true, default: '' },
      position: { type: String, trim: true, default: '' },
      font: { type: String, trim: true, default: '' },
      color: { type: String, trim: true, default: '' },
      deliveryType: { type: String, trim: true, default: '' },
      animatedCaptions: { type: Boolean, default: false },
      socialCaptions: { type: Boolean, default: false },
      notes: { type: String, trim: true, default: '' },
    },
    deliverySpecs: {
      requiredDate: { type: Date, default: null },
      aspectRatio: { type: String, trim: true, default: '' },
      outputFormat: { type: String, trim: true, default: '' },
      versionsCount: { type: Number, min: 1, default: 1 },
      platform: { type: String, trim: true, default: '' },
    },
    revisions: [revisionSchema],
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Assign a readable projectCode and manage paidAt automatically on save.
projectSchema.pre('save', function () {
  if (!this.projectCode && this._id) {
    const year = new Date().getFullYear();
    this.projectCode = `EF-${year}-${String(this._id).slice(-4).toUpperCase()}`;
  }

  if (this.status === 'paid') {
    if (!this.paidAt) this.paidAt = new Date();
    this.paymentStatus = 'successful';
    this.progress = 100;
  } else {
    this.paidAt = null;
  }
});

// Speeds up dashboard and client-history queries.
projectSchema.index({ user: 1, status: 1, deadline: 1 });
projectSchema.index({ client: 1, createdAt: -1 });

module.exports = mongoose.model('Project', projectSchema);
module.exports.STATUSES = STATUSES;
module.exports.PAYMENT_STATUSES = PAYMENT_STATUSES;
