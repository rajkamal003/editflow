// Protected admin calendar activity routes.
const express = require('express');
const { body, param } = require('express-validator');
const {
  getActivities,
  createActivity,
  updateActivity,
  deleteActivity,
} = require('../controllers/activityController');
const { ACTIVITY_CATEGORIES } = require('../models/Activity');
const protect = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect, requireRole('admin'));

const idRule = [param('id').isMongoId().withMessage('Invalid activity ID')];

const createRules = [
  body('title').trim().notEmpty().withMessage('Activity title is required'),
  body('category').optional().isIn(ACTIVITY_CATEGORIES).withMessage('Invalid activity category'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('client').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid client ID'),
  body('project').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid project ID'),
];

const updateRules = [
  ...idRule,
  body('title').optional().trim().notEmpty().withMessage('Activity title cannot be empty'),
  body('category').optional().isIn(ACTIVITY_CATEGORIES).withMessage('Invalid activity category'),
  body('date').optional().isISO8601().withMessage('Invalid date'),
];

router.get('/', getActivities);
router.post('/', createRules, validate, createActivity);
router.put('/:id', updateRules, validate, updateActivity);
router.delete('/:id', idRule, validate, deleteActivity);

module.exports = router;
