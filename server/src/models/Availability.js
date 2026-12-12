// Studio working-hours configuration used to compute open appointment slots.
const mongoose = require('mongoose');

const availabilitySchema = new mongoose.Schema(
  {
    adminUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    timezone: { type: String, trim: true, default: 'Asia/Kolkata' },
    slotDurationMinutes: { type: Number, default: 30, min: 15, max: 120 },
    workingDays: { type: [Number], default: [1, 2, 3, 4, 5, 6] }, // 0=Sun..6=Sat
    startHour: { type: Number, default: 10, min: 0, max: 23 },
    endHour: { type: Number, default: 19, min: 1, max: 24 },
    blockedDates: { type: [String], default: [] }, // YYYY-MM-DD strings
  },
  { timestamps: true }
);

module.exports = mongoose.model('Availability', availabilitySchema);
