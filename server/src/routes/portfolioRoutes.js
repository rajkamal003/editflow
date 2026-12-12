// Routes for public approved portfolio gallery and admin portfolio curation.
const express = require('express');
const { body, param } = require('express-validator');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');
const { PORTFOLIO_CATEGORIES } = require('../models/PortfolioItem');
const {
  createPortfolioItem,
  deletePortfolioItem,
  getAdminPortfolio,
  getPublicPortfolio,
  updatePortfolioItem,
} = require('../controllers/portfolioController');

const router = express.Router();

// Public approved showcase (never returns unapproved drafts or private uploads).
router.get('/', getPublicPortfolio);

router.use(auth, requireRole('admin'));

router.get('/admin', getAdminPortfolio);

router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('category').isIn(PORTFOLIO_CATEGORIES).withMessage('Select a valid portfolio category'),
    body('mediaType').optional().isIn(['video', 'image']).withMessage('Invalid media type'),
  ],
  validate,
  createPortfolioItem
);

router.put(
  '/:id',
  [
    param('id').isMongoId().withMessage('Invalid portfolio id'),
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('category').optional().isIn(PORTFOLIO_CATEGORIES).withMessage('Invalid portfolio category'),
  ],
  validate,
  updatePortfolioItem
);

router.delete(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid portfolio id')],
  validate,
  deletePortfolioItem
);

module.exports = router;
