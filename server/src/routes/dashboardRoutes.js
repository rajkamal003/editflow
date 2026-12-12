// Protected admin dashboard summary route.
const express = require('express');
const { getDashboard } = require('../controllers/dashboardController');
const protect = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');

const router = express.Router();

router.get('/', protect, requireRole('admin'), getDashboard);

module.exports = router;
