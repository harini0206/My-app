const express = require('express');
const {
  listGuards,
  manageGuard,
  listShifts,
  createShift,
  updateShiftStatus,
  updateMyDutyStatus,
  listGuardActivities,
} = require('../controllers/guardController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

// Admin guard directory & management
router.get('/', authorize('admin'), listGuards);
router.patch('/:id/manage', authorize('admin'), manageGuard);

// Shifts (Guard sees own; Admin manages all)
router.get('/shifts', authorize('guard', 'admin'), listShifts);
router.post('/shifts', authorize('admin'), createShift);
router.patch('/shifts/:id/status', authorize('guard', 'admin'), updateShiftStatus);

// Duty status & activity audit logs
router.patch('/duty', authorize('guard'), updateMyDutyStatus);
router.get('/activities', authorize('guard', 'admin'), listGuardActivities);

module.exports = router;
