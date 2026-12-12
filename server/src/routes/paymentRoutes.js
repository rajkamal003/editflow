// Routes for payment configuration, offline recording, Razorpay test checkout, and webhooks.
const express = require('express');
const { body, param } = require('express-validator');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { PAYMENT_METHODS, PAYMENT_TYPES } = require('../models/Payment');
const {
  createRazorpayOrderHandler,
  getPaymentConfig,
  getPayments,
  getProjectPayments,
  razorpayWebhookHandler,
  recordOfflinePayment,
  verifyRazorpayPaymentHandler,
} = require('../controllers/paymentController');

const router = express.Router();

// Public webhook verified by Razorpay HMAC signature.
router.post('/razorpay/webhook', razorpayWebhookHandler);

router.use(auth);

router.get('/config', getPaymentConfig);
router.get('/', getPayments);
router.get(
  '/project/:projectId',
  [param('projectId').isMongoId().withMessage('Invalid project id')],
  validate,
  getProjectPayments
);

router.post(
  '/offline',
  requireRole('admin'),
  [
    body('projectId').isMongoId().withMessage('Valid project id is required'),
    body('amount').isFloat({ min: 1 }).withMessage('Amount must be at least 1'),
    body('method').optional().isIn(PAYMENT_METHODS).withMessage('Invalid payment method'),
    body('paymentType').optional().isIn(PAYMENT_TYPES).withMessage('Invalid payment type'),
  ],
  validate,
  recordOfflinePayment
);

router.post(
  '/razorpay/order',
  [
    body('projectId').isMongoId().withMessage('Valid project id is required'),
    body('amount').optional().isFloat({ min: 1 }).withMessage('Amount must be at least 1'),
    body('paymentType').optional().isIn(PAYMENT_TYPES).withMessage('Invalid payment type'),
  ],
  validate,
  createRazorpayOrderHandler
);

router.post(
  '/razorpay/verify',
  [
    body('razorpay_order_id').trim().notEmpty().withMessage('Order id is required'),
    body('razorpay_payment_id').trim().notEmpty().withMessage('Payment id is required'),
    body('razorpay_signature').trim().notEmpty().withMessage('Payment signature is required'),
  ],
  validate,
  verifyRazorpayPaymentHandler
);

module.exports = router;
