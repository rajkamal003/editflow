// Checks express-validator results and returns 400 with field-level errors if invalid.
const { validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array().map((err) => ({
    field: err.path || err.param,
    message: err.msg,
  }));

  return res.status(400).json({ message: 'Validation failed', errors });
};

module.exports = validate;
