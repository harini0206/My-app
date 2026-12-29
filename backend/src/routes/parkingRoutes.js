const express = require('express');
const {
  listSlots,
  createSlot,
  allocateSlot,
  releaseSlot,
  listParkingHistory,
} = require('../controllers/parkingController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/slots', listSlots);
router.post('/slots', authorize('admin'), createSlot);
router.post('/allocate', allocateSlot);
router.post('/release/:slotId', releaseSlot);
router.get('/history', listParkingHistory);

module.exports = router;
