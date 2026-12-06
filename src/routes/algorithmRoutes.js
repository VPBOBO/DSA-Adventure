const express = require('express');
const router = express.Router();
const algorithmController = require('../controllers/algorithmController');
const { requireAuth } = require('../middleware/authMiddleware');

router.post('/datasets/generate', requireAuth, algorithmController.generateDataset);
router.post('/algorithms/visualize', requireAuth, algorithmController.runVisualization);
router.post('/algorithms/performance', requireAuth, algorithmController.runPerformance);

module.exports = router;
