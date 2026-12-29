const express = require('express');
const {
  listVisitors,
  getVisitorStats,
  createVisitor,
  generateQrPass,
  verifyPassCode,
  updateVisitorStatus,
} = require('../controllers/visitorController');
const { protect, authorize } = require('../middleware/auth');
const { idempotencyGuard } = require('../middleware/idempotency');

const router = express.Router();

router.use(protect);

router.get('/', listVisitors);
router.get('/stats', getVisitorStats);
router.post('/', idempotencyGuard, createVisitor);
router.post('/:id/qr', authorize('resident', 'admin'), generateQrPass);
router.post('/verify-pass', authorize('guard', 'admin'), verifyPassCode);
router.patch('/:id/status', updateVisitorStatus);

module.exports = router;
