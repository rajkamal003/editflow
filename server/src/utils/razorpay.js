// Razorpay REST order creation and HMAC-SHA256 signature verification helpers.
const crypto = require('crypto');

function getRazorpayCredentials() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  return { keyId, keySecret, webhookSecret };
}

function isRazorpayConfigured() {
  const { keyId, keySecret } = getRazorpayCredentials();
  return Boolean(
    keyId &&
      keySecret &&
      !keyId.includes('your_key_id') &&
      !keySecret.includes('your_razorpay_key_secret')
  );
}

async function createRazorpayOrder({ amountInRupees, receipt, notes = {} }) {
  const { keyId, keySecret } = getRazorpayCredentials();
  if (!isRazorpayConfigured()) {
    const err = new Error('Razorpay test credentials are not configured on the server');
    err.statusCode = 503;
    throw err;
  }

  const amountPaise = Math.round(Number(amountInRupees) * 100);
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      notes,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    const err = new Error(data?.error?.description || 'Failed to create Razorpay order');
    err.statusCode = 502;
    throw err;
  }

  return data;
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  const { keySecret } = getRazorpayCredentials();
  if (!keySecret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return timingSafeHexEqual(expected, signature);
}

function verifyWebhookSignature(rawBody, signatureHeader) {
  const { webhookSecret } = getRazorpayCredentials();
  if (!webhookSecret || !rawBody || !signatureHeader) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  return timingSafeHexEqual(expected, String(signatureHeader));
}

module.exports = {
  getRazorpayCredentials,
  isRazorpayConfigured,
  createRazorpayOrder,
  verifyCheckoutSignature,
  verifyWebhookSignature,
};
