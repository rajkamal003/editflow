// Calendar activity items (deadlines, appointments, deliveries, reminders).
const mongoose = require('mongoose');

const ACTIVITY_CATEGORIES = [
  'editing_deadline',
  'appointment',
  'delivery',
  'payment_reminder',
  'revision_deadline',
  'consultation',
  'discussion',
];

const activitySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', default: null },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: ACTIVITY_CATEGORIES, default: 'editing_deadline' },
    date: { type: Date, required: true },
    endDate: { type: Date, default: null },
    notes: { type: String, trim: true, default: '' },
    completed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

activitySchema.index({ user: 1, date: 1 });

module.exports = mongoose.model('Activity', activitySchema);
module.exports.ACTIVITY_CATEGORIES = ACTIVITY_CATEGORIES;
