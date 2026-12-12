// Tracks payments linked to a project and client (both Razorpay test mode and authorized offline entries).
const mongoose = require('mongoose');

const PAYMENT_METHODS = ['upi', 'card', 'netbanking', 'wallet', 'razorpay', 'offline'];
const PAYMENT_TYPES = ['full', 'advance', 'balance'];
const GATEWAYS = ['razorpay_test', 'offline'];
const PAYMENT_STATUSES = [
  'pending',
  'processing',
  'successful',
  'partially_paid',
  'failed',
  'refunded',
];

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    invoiceNumber: { type: String, trim: true, required: true },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'INR', uppercase: true, trim: true },
    paymentType: { type: String, enum: PAYMENT_TYPES, default: 'full' },
    method: { type: String, enum: PAYMENT_METHODS, default: 'upi' },
    gateway: { type: String, enum: GATEWAYS, default: 'offline' },
    status: { type: String, enum: PAYMENT_STATUSES, default: 'pending' },
    razorpayOrderId: { type: String, trim: true, default: '' },
    razorpayPaymentId: { type: String, trim: true, default: '' },
    razorpaySignature: { type: String, trim: true, default: '' },
    transactionRef: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index({ client: 1, createdAt: -1 });
paymentSchema.index({ project: 1, createdAt: -1 });
paymentSchema.index({ razorpayOrderId: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
module.exports.PAYMENT_METHODS = PAYMENT_METHODS;
module.exports.PAYMENT_TYPES = PAYMENT_TYPES;
module.exports.PAYMENT_STATUSES = PAYMENT_STATUSES;
