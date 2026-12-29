const express = require('express');
const { listAlerts, createAlert, resolveAlert } = require('../controllers/alertController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', listAlerts);
router.post('/', authorize('guard', 'admin'), createAlert);
router.patch('/:id/resolve', authorize('guard', 'admin'), resolveAlert);

module.exports = router;
