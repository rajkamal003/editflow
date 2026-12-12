// Availability and appointment booking routes with role-based access control.
const express = require('express');
const { body, param } = require('express-validator');
const {
  getAvailability,
  updateAvailability,
  getAvailableSlots,
  getAppointments,
  createAppointment,
  updateAppointment,
} = require('../controllers/appointmentController');
const {
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
  MEETING_TYPES,
} = require('../models/Appointment');
const protect = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

const createRules = [
  body('type')
    .isIn(APPOINTMENT_TYPES)
    .withMessage('Please select a valid appointment type'),
  body('meetingType')
    .optional()
    .isIn(MEETING_TYPES)
    .withMessage('Invalid meeting type'),
  body('startTime').isISO8601().withMessage('Valid startTime is required'),
  body('contactName').trim().notEmpty().withMessage('Contact name is required'),
  body('project').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid project ID'),
  body('client').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid client ID'),
];

const updateRules = [
  param('id').isMongoId().withMessage('Invalid appointment ID'),
  body('status')
    .optional()
    .isIn(APPOINTMENT_STATUSES)
    .withMessage('Invalid appointment status'),
  body('startTime').optional().isISO8601().withMessage('Invalid startTime'),
];

router.get('/availability', getAvailability);
router.put('/availability', requireRole('admin'), updateAvailability);
router.get('/slots', getAvailableSlots);
router.get('/', getAppointments);
router.post('/', createRules, validate, createAppointment);
router.patch('/:id', updateRules, validate, updateAppointment);

module.exports = router;
