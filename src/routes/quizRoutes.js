const express = require('express');
const router = express.Router();
const quizController = require('../controllers/quizController');
const { requireAuth } = require('../middleware/authMiddleware');

router.get('/quizzes', requireAuth, quizController.listQuizzes);
router.get('/quizzes/:quizId', requireAuth, quizController.getQuiz);
router.post('/quizzes/:quizId/submit', requireAuth, quizController.submitQuiz);
router.get('/quiz-attempts/me', requireAuth, quizController.getMyAttempts);

module.exports = router;
