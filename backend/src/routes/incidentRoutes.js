const express = require('express');
const multer = require('multer');
const {
  createIncident,
  listIncidents,
  assignIncident,
  updateIncidentStatus,
} = require('../controllers/incidentController');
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

router.get('/', listIncidents);
router.post('/', idempotencyGuard, upload.single('photo'), createIncident);
router.patch('/:id/assign', authorize('admin'), assignIncident);
router.patch('/:id/status', authorize('guard', 'admin'), updateIncidentStatus);

module.exports = router;
