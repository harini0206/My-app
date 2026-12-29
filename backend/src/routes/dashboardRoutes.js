const express = require('express');
const multer = require('multer');
const {
  getDashboard,
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
} = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/auth');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Only PNG, JPEG, WEBP, or PDF attachments are allowed');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

const router = express.Router();

router.use(protect);

router.get('/dashboard', getDashboard);
router.get('/announcements', listAnnouncements);
router.post('/announcements', authorize('admin'), upload.single('attachment'), createAnnouncement);
router.patch('/announcements/:id', authorize('admin'), updateAnnouncement);

module.exports = router;
