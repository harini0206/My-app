const express = require('express');
const {
  createHelpRequest,
  listHelpRequests,
  respondToHelpRequest,
  updateHelpRequestStatus,
} = require('../controllers/helpRequestController');
const { protect, authorize } = require('../middleware/auth');
const { idempotencyGuard } = require('../middleware/idempotency');

const router = express.Router();

router.use(protect, authorize('resident', 'admin'));

router.get('/', listHelpRequests);
router.post('/', idempotencyGuard, createHelpRequest);
router.post('/:id/respond', respondToHelpRequest);
router.patch('/:id/status', updateHelpRequestStatus);

module.exports = router;
