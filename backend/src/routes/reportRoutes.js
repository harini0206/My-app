const express = require('express');
const { getReportSummary, exportReport } = require('../controllers/reportController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/summary', getReportSummary);
router.get('/export', exportReport);

module.exports = router;
