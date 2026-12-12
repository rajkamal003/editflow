// Routes for live analytics, saved report snapshots, and business history records.
const express = require('express');
const { body, param } = require('express-validator');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const {
  createSavedReport,
  deleteSavedReport,
  getAnalytics,
  getHistory,
  getSavedReports,
} = require('../controllers/reportController');

const router = express.Router();

router.use(auth);
router.use(requireRole('admin'));

router.get('/analytics', getAnalytics);
router.get('/history', getHistory);
router.get('/', getSavedReports);

router.post(
  '/',
  [body('title').optional().trim().notEmpty().withMessage('Report title cannot be blank')],
  validate,
  createSavedReport
);

router.delete(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid report id')],
  validate,
  deleteSavedReport
);

module.exports = router;
