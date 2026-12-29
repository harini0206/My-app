const express = require('express');
const { triggerSos, listSosHistory, updateSosStatus } = require('../controllers/sosController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.post('/', authorize('resident', 'guard', 'admin'), triggerSos);
router.get('/', listSosHistory);
router.patch('/:id/status', authorize('guard', 'admin'), updateSosStatus);

module.exports = router;
