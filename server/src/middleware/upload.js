// Configures private disk uploads via multer with strict type and size validation.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const ALLOWED_EXTENSIONS = new Set([
  '.mp4',
  '.mov',
  '.mkv',
  '.webm',
  '.avi',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.mp3',
  '.wav',
  '.aac',
  '.m4a',
  '.srt',
  '.vtt',
  '.pdf',
]);

const BLOCKED_MIMES = new Set([
  'text/html',
  'application/javascript',
  'text/javascript',
  'application/x-msdownload',
  'application/x-sh',
  'image/svg+xml',
]);

const getUploadDir = () => {
  const folder = process.env.NODE_ENV === 'test' ? 'private_test' : 'private';
  const dir = path.join(__dirname, '..', '..', 'uploads', folder);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, getUploadDir());
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext) || BLOCKED_MIMES.has(file.mimetype)) {
    const err = new Error(`Unsupported file type (${ext || file.mimetype}).`);
    err.statusCode = 400;
    return cb(err);
  }
  return cb(null, true);
};

// Build middleware per request so MAX_UPLOAD_MB changes are respected immediately.
const uploadMedia = (req, res, next) => {
  const maxMb = Number(process.env.MAX_UPLOAD_MB) || 100;
  const handler = multer({
    storage,
    fileFilter,
    limits: { fileSize: Math.floor(maxMb * 1024 * 1024), files: 10 },
  }).array('files', 10);

  return handler(req, res, next);
};

module.exports = { uploadMedia, getUploadDir, ALLOWED_EXTENSIONS };
