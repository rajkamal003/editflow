// Handles registration, captcha-protected login, profile/password updates, and OTP password reset.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Client = require('../models/Client');
const Notification = require('../models/Notification');
const PasswordReset = require('../models/PasswordReset');
const asyncHandler = require('../middleware/asyncHandler');
const { createCaptcha, verifyCaptcha } = require('../utils/captcha');
const { sendEmail } = require('../utils/mailer');

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const FORGOT_MSG = 'If an account with that email exists, a reset OTP has been sent.';

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const formatUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role || 'client',
  phone: user.phone || '',
  company: user.company || '',
  avatarUrl: user.avatarUrl || '',
});

const getCaptcha = (req, res) => {
  res.json(createCaptcha());
};

const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, company } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    return res.status(409).json({ message: 'Email already registered' });
  }

  // Public registration always creates a client account (never self-assigned admin).
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: 'client',
    phone: phone ? phone.trim() : '',
    company: company ? company.trim() : '',
  });

  // Link to an existing unlinked client record with the same email, or create one under the primary admin.
  const primaryAdmin = await User.findOne({ role: 'admin' }).sort({ createdAt: 1 }).select('_id');
  const existingClient = await Client.findOne({
    email: normalizedEmail,
    accountUser: null,
  });

  if (existingClient) {
    existingClient.accountUser = user._id;
    existingClient.lastInteractionAt = new Date();
    await existingClient.save();
  } else {
    await Client.create({
      user: primaryAdmin ? primaryAdmin._id : null,
      accountUser: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      company: user.company,
      category: 'Client Portal',
    });
  }

  if (primaryAdmin) {
    await Notification.create({
      recipient: primaryAdmin._id,
      type: 'client_registered',
      title: 'New client registered',
      message: `${user.name} (${user.email}) created a client account.`,
      link: '/clients',
    });
  }

  const token = signToken(user._id);
  return res.status(201).json({ user: formatUser(user), token });
});

const login = asyncHandler(async (req, res) => {
  const { email, password, captchaId, captchaAnswer } = req.body;

  const captchaCheck = verifyCaptcha(captchaId, captchaAnswer);
  if (!captchaCheck.ok) {
    return res.status(400).json({ message: captchaCheck.message });
  }

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const token = signToken(user._id);
  return res.json({ user: formatUser(user), token });
});

const getMe = (req, res) => {
  res.json({ user: formatUser(req.user) });
};

const updateProfile = asyncHandler(async (req, res) => {
  req.user.name = req.body.name.trim();
  if (req.body.phone !== undefined) req.user.phone = String(req.body.phone).trim();
  if (req.body.company !== undefined) req.user.company = String(req.body.company).trim();
  await req.user.save();
  res.json({ user: formatUser(req.user) });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!user || !(await user.comparePassword(currentPassword))) {
    return res.status(400).json({ message: 'Current password is incorrect' });
  }

  user.password = newPassword;
  await user.save();

  return res.json({ message: 'Password updated' });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const user = await User.findOne({ email });

  if (!user) {
    return res.json({ message: FORGOT_MSG });
  }

  const existing = await PasswordReset.findOne({ email });
  if (
    existing &&
    existing.expiresAt > new Date() &&
    Date.now() - existing.lastSentAt.getTime() < OTP_COOLDOWN_MS
  ) {
    return res.json({ message: FORGOT_MSG });
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = await bcrypt.hash(otp, 10);

  await PasswordReset.deleteMany({ email });
  await PasswordReset.create({
    email,
    otpHash,
    expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
    attempts: 0,
    lastSentAt: new Date(),
  });

  await sendEmail({
    to: user.email,
    subject: 'EditFlow Password Reset OTP',
    text: `Your EditFlow password reset code is: ${otp}\n\nThis code expires in 10 minutes. If you did not request this, you can ignore this email.`,
  });

  return res.json({ message: FORGOT_MSG });
});

const resetPassword = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const { otp, newPassword } = req.body;

  const record = await PasswordReset.findOne({ email });
  if (!record || record.expiresAt <= new Date()) {
    if (record) await record.deleteOne();
    return res.status(400).json({ message: 'Invalid or expired OTP' });
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    return res.status(429).json({
      message: 'Too many invalid attempts. Please request a new OTP.',
    });
  }

  const matches = await bcrypt.compare(String(otp).trim(), record.otpHash);
  if (!matches) {
    record.attempts += 1;
    await record.save();
    return res.status(400).json({ message: 'Invalid or expired OTP' });
  }

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(400).json({ message: 'Invalid or expired OTP' });
  }

  user.password = newPassword;
  await user.save();
  await PasswordReset.deleteMany({ email });

  return res.json({ message: 'Password reset successful. You can now sign in.' });
});

module.exports = {
  getCaptcha,
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
};
