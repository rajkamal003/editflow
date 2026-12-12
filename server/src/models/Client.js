// Client profile belonging to an editor (user) and optionally linked to a client login (accountUser).
const mongoose = require('mongoose');

const CLIENT_STATUSES = ['active', 'inactive', 'archived'];

const clientSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    accountUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    company: { type: String, trim: true, default: '' },
    category: { type: String, trim: true, default: 'General' },
    avatarUrl: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    status: { type: String, enum: CLIENT_STATUSES, default: 'active' },
    lastInteractionAt: { type: Date, default: Date.now },
    rating: { type: Number, min: 1, max: 5, default: null },
    feedback: { type: String, trim: true, default: '' },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

clientSchema.index({ user: 1, isArchived: 1 });
clientSchema.index({ accountUser: 1 });

module.exports = mongoose.model('Client', clientSchema);
module.exports.CLIENT_STATUSES = CLIENT_STATUSES;
