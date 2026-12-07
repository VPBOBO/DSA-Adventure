const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.use(requireAuth, requireRole('ADMIN'));

// Classrooms & Gradebook
router.get('/classes', adminController.listClassrooms);
router.get('/classes/overview', adminController.getClassroomsOverview);
router.post('/classes', adminController.createClassroom);
router.patch('/classes/:classroomId/weights', adminController.updateClassroomWeights);
router.delete('/classes/:classroomId', adminController.deleteClassroom);
router.get('/classes/:classroomId/gradebook', adminController.getClassroomGradebook);
router.get('/classes/:classroomId/gradebook.csv', adminController.exportClassroomGradebookCsv);
router.post('/classes/:classroomId/enroll', adminController.enrollStudentInClassroom);
router.delete('/classes/:classroomId/enroll/:userId', adminController.removeStudentFromClassroom);

// Games
router.get('/games', adminController.listGames);
router.post('/games', adminController.createGame);
router.delete('/games/:gameId', adminController.deleteGame);

// Users
router.get('/users', adminController.listUsers);
router.post('/users', adminController.createUser);
router.patch('/users/:userId', adminController.updateUser);

// Topics
router.post('/topics', adminController.createTopic);
router.put('/topics/:topicId', adminController.updateTopic);
router.delete('/topics/:topicId', adminController.deleteTopic);

// Quizzes & Questions
router.post('/quizzes', adminController.createQuiz);
router.delete('/quizzes/:quizId', adminController.deleteQuiz);
router.post('/questions', adminController.createQuestion);

// Submission Review, Overrides & Reports
router.patch('/game-submissions/:submissionId', adminController.reviewGameSubmission);
router.patch('/quiz-attempts/:attemptId', adminController.reviewQuizAttempt);
router.get('/reports', adminController.getOverviewReports);
router.delete('/feedback/:feedbackId', adminController.deleteFeedback);

// Maintenance & Data Cleanup
router.post('/maintenance/reset-activity', adminController.resetStudentActivity);
router.post('/maintenance/clean-slate', adminController.cleanAppSlate);

module.exports = router;
