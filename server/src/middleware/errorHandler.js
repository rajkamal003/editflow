// Handles unknown routes (404) and formats thrown errors cleanly without stack traces.
const notFound = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
};

const errorHandler = (err, req, res, next) => {
  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return res.status(400).json({ message: 'Validation failed', errors });
  }

  // Invalid MongoDB ObjectId
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid ID format' });
  }

  // MongoDB duplicate key (e.g., email already exists)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return res.status(409).json({ message: `Duplicate value for ${field}` });
  }

  // Invalid or expired JWT
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Not authorized, invalid token' });
  }

  // Multer upload validation errors
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = process.env.MAX_UPLOAD_MB || 100;
      return res.status(400).json({ message: `File exceeds the ${maxMb} MB size limit` });
    }
    return res.status(400).json({ message: err.message || 'File upload failed' });
  }

  // Intentional HTTP errors thrown by controllers (statusCode < 500)
  const status = err.statusCode || 500;
  const message = status < 500 && err.message ? err.message : 'Server error';

  if (status >= 500) {
    console.error(err);
  }

  return res.status(status).json({ message });
};

module.exports = { notFound, errorHandler };
