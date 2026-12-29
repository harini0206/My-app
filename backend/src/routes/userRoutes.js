const express = require('express');
const multer = require('multer');
const {
  listUsers,
  updateMyProfile,
  uploadMyAvatar,
  adminUpdateUser,
  toggleUserStatus,
  listResidentDirectory,
  updateDirectoryPrivacy,
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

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

// Self-service profile management (Resident, Guard, Admin)
router.patch('/profile', updateMyProfile);
router.post('/profile/avatar', upload.single('avatar'), uploadMyAvatar);

// Neighbourhood Resident Directory (Residents & Admins only)
router.get('/directory', authorize('resident', 'admin'), listResidentDirectory);
router.patch('/directory/privacy', authorize('resident', 'admin'), updateDirectoryPrivacy);

// Admin-only user directory & management
router.get('/', authorize('admin'), listUsers);
router.patch('/:id', authorize('admin'), adminUpdateUser);
router.patch('/:id/status', authorize('admin'), toggleUserStatus);

module.exports = router;
