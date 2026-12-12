// Routes for recipient-scoped in-app notifications.
const express = require('express');
const { param } = require('express-validator');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} = require('../controllers/notificationController');

const router = express.Router();

router.use(auth);

router.get('/', getMyNotifications);
router.patch('/read-all', markAllNotificationsRead);
router.patch(
  '/:id/read',
  [param('id').isMongoId().withMessage('Invalid notification id')],
  validate,
  markNotificationRead
);

module.exports = router;
