const express = require('express');
const { globalSearch, getSearchSuggestions } = require('../controllers/searchController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', globalSearch);
router.get('/suggestions', getSearchSuggestions);

module.exports = router;
