// Scheduled editing consultations and project discussions with conflict indexes.
const mongoose = require('mongoose');

const APPOINTMENT_TYPES = [
  'Video Editing Consultation',
  'Project Discussion',
  'Wedding Film Discussion',
  'Editing Requirements Discussion',
  'Revision Discussion',
  'General Consultation',
  'Custom Session',
];

const MEETING_TYPES = ['Online Video Call', 'Phone Call', 'In-Person'];
const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'rescheduled', 'completed', 'cancelled'];

const appointmentSchema = new mongoose.Schema(
  {
    adminUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    clientUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    type: { type: String, enum: APPOINTMENT_TYPES, required: true },
    meetingType: { type: String, enum: MEETING_TYPES, default: 'Online Video Call' },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    timezone: { type: String, trim: true, default: 'Asia/Kolkata' },
    durationMinutes: { type: Number, default: 30, min: 15 },
    status: { type: String, enum: APPOINTMENT_STATUSES, default: 'pending' },
    contactName: { type: String, required: true, trim: true },
    contactEmail: { type: String, trim: true, default: '' },
    contactPhone: { type: String, trim: true, default: '' },
    clientNotes: { type: String, trim: true, default: '' },
    adminNotes: { type: String, trim: true, default: '' },
    meetingLink: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

appointmentSchema.index({ adminUser: 1, startTime: 1, status: 1 });
appointmentSchema.index({ client: 1, startTime: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
module.exports.APPOINTMENT_TYPES = APPOINTMENT_TYPES;
module.exports.MEETING_TYPES = MEETING_TYPES;
module.exports.APPOINTMENT_STATUSES = APPOINTMENT_STATUSES;
