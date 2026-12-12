// Protected client CRUD routes with express-validator rules.
const express = require('express');
const { body, param } = require('express-validator');
const {
  getClients,
  createClient,
  getClientById,
  updateClient,
  deleteClient,
} = require('../controllers/clientController');
const protect = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const validate = require('../middleware/validate');

const router = express.Router();

const idRule = [param('id').isMongoId().withMessage('Invalid client ID')];

const optionalContactRules = [
  body('email')
    .optional({ values: 'falsy' })
    .trim()
    .isEmail()
    .withMessage('Valid email is required'),
  body('phone').optional().trim().isString().withMessage('Phone must be text'),
  body('notes').optional().trim().isString().withMessage('Notes must be text'),
];

const createRules = [
  body('name').trim().notEmpty().withMessage('Client name is required'),
  ...optionalContactRules,
];

const updateRules = [
  ...idRule,
  body('name').optional().trim().notEmpty().withMessage('Client name cannot be empty'),
  ...optionalContactRules,
];

router.use(protect, requireRole('admin'));

router.get('/', getClients);
router.post('/', createRules, validate, createClient);
router.get('/:id', idRule, validate, getClientById);
router.put('/:id', updateRules, validate, updateClient);
router.delete('/:id', idRule, validate, deleteClient);

module.exports = router;
