// Restricts route access to users with one of the allowed roles.
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Access denied for your account role' });
  }
  return next();
};

module.exports = requireRole;
