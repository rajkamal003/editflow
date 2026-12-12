// Protected project and revision routes with express-validator rules.
const express = require('express');
const { body, param, query } = require('express-validator');
const {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  addRevision,
  deleteRevision,
} = require('../controllers/projectController');
const { STATUSES } = require('../models/Project');
const protect = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');

const router = express.Router();

const idRule = [param('id').isMongoId().withMessage('Invalid project ID')];

const listRules = [
  query('status')
    .optional()
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
];

const createRules = [
  body('client').isMongoId().withMessage('Valid client ID is required'),
  body('title').trim().notEmpty().withMessage('Project title is required'),
  body('deadline').isISO8601().withMessage('Deadline must be a valid date'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be 0 or greater'),
  body('status')
    .optional()
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
];

const updateRules = [
  ...idRule,
  body('client').optional().isMongoId().withMessage('Valid client ID is required'),
  body('title').optional().trim().notEmpty().withMessage('Project title cannot be empty'),
  body('deadline').optional().isISO8601().withMessage('Deadline must be a valid date'),
  body('price').optional().isFloat({ min: 0 }).withMessage('Price must be 0 or greater'),
  body('status')
    .optional()
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
];

const addRevisionRules = [
  ...idRule,
  body('note').trim().notEmpty().withMessage('Revision note is required'),
];

const deleteRevisionRules = [
  ...idRule,
  param('revisionId').isMongoId().withMessage('Invalid revision ID'),
];

router.use(protect, requireRole('admin'));

router.get('/', listRules, validate, getProjects);
router.post('/', createRules, validate, createProject);
router.get('/:id', idRule, validate, getProjectById);
router.put('/:id', updateRules, validate, updateProject);
router.delete('/:id', idRule, validate, deleteProject);

router.post('/:id/revisions', addRevisionRules, validate, addRevision);
router.delete('/:id/revisions/:revisionId', deleteRevisionRules, validate, deleteRevision);

module.exports = router;
