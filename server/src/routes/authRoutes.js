// Auth routes: captcha, register, login, password reset OTP, and account updates.
const express = require('express');
const { body } = require('express-validator');
const {
  getCaptcha,
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');
const protect = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

const registerRules = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').trim().isEmail().withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
  body('captchaId').trim().notEmpty().withMessage('Captcha is required'),
  body('captchaAnswer').trim().notEmpty().withMessage('Captcha answer is required'),
];

const profileRules = [
  body('name').trim().notEmpty().withMessage('Name is required'),
];

const passwordRules = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters'),
];

const forgotRules = [
  body('email').trim().isEmail().withMessage('Valid email is required'),
];

const resetRules = [
  body('email').trim().isEmail().withMessage('Valid email is required'),
  body('otp')
    .trim()
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('OTP must be a 6-digit code'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters'),
];

router.get('/captcha', getCaptcha);
router.post('/register', registerRules, validate, register);
router.post('/login', loginRules, validate, login);
router.post('/forgot-password', forgotRules, validate, forgotPassword);
router.post('/reset-password', resetRules, validate, resetPassword);
router.get('/me', protect, getMe);
router.put('/profile', protect, profileRules, validate, updateProfile);
router.put('/password', protect, passwordRules, validate, changePassword);

module.exports = router;
