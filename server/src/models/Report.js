// Saved analytics report snapshot generated from live database records.
const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    periodStart: { type: Date, default: null },
    periodEnd: { type: Date, default: null },
    metrics: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

reportSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Report', reportSchema);
