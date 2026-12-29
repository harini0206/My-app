const express = require('express');
const multer = require('multer');
const {
  createComplaint,
  listComplaints,
  manageComplaint,
} = require('../controllers/complaintController');
const { protect, authorize } = require('../middleware/auth');
const { idempotencyGuard } = require('../middleware/idempotency');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Only PNG, JPEG, and WEBP image files are allowed');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

const router = express.Router();

router.use(protect);

router.get('/', listComplaints);
router.post('/', idempotencyGuard, upload.single('image'), createComplaint);
router.patch('/:id/manage', authorize('admin'), manageComplaint);

module.exports = router;
