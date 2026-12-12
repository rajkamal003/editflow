// Client portal routes strictly scoped to the logged-in client account.
const express = require('express');
const { body, param } = require('express-validator');
const {
  getMyProjects,
  getMyProjectById,
  submitRequest,
  requestRevision,
} = require('../controllers/clientPortalController');
const protect = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect, requireRole('client'));

const requestRules = [
  body('service').trim().notEmpty().withMessage('Editing service is required'),
  body('title').trim().notEmpty().withMessage('Project title is required'),
  body('deadline').isISO8601().withMessage('Required delivery date must be a valid date'),
];

const revisionRules = [
  param('id').isMongoId().withMessage('Invalid project ID'),
  body('note').trim().notEmpty().withMessage('Revision note is required'),
];

router.get('/projects', getMyProjects);
router.get(
  '/projects/:id',
  [param('id').isMongoId().withMessage('Invalid project ID')],
  validate,
  getMyProjectById
);
router.post('/requests', requestRules, validate, submitRequest);
router.post('/projects/:id/revisions', revisionRules, validate, requestRevision);

module.exports = router;
