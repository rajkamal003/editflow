// Protected file upload, listing, authorized download, and deletion routes.
const express = require('express');
const { param } = require('express-validator');
const {
  uploadFiles,
  getProjectFiles,
  downloadFile,
  deleteFile,
} = require('../controllers/fileController');
const protect = require('../middleware/auth');
const { uploadMedia } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.post('/upload', uploadMedia, uploadFiles);
router.get(
  '/project/:projectId',
  [param('projectId').isMongoId().withMessage('Invalid project ID')],
  validate,
  getProjectFiles
);
router.get(
  '/:id/download',
  [param('id').isMongoId().withMessage('Invalid file ID')],
  validate,
  downloadFile
);
router.delete(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid file ID')],
  validate,
  deleteFile
);

module.exports = router;
