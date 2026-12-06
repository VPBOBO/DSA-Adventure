const express = require('express');
const router = express.Router();
const contentController = require('../controllers/contentController');
const { requireAuth } = require('../middleware/authMiddleware');

router.get('/topics', requireAuth, contentController.getTopics);
router.get('/topics/:topicId', requireAuth, contentController.getTopicDetails);
router.get('/algorithms', requireAuth, contentController.getAllAlgorithms);
router.get('/progress', requireAuth, contentController.getProgress);
router.patch('/progress', requireAuth, contentController.updateProgress);
router.get('/adventure/leaderboard', requireAuth, contentController.getAdventureLeaderboard);
router.post('/feedback', requireAuth, contentController.submitFeedback);

module.exports = router;
