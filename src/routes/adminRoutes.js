const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.use(requireAuth, requireRole('INSTRUCTOR', 'ADMIN'));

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
router.post('/games/:gameId/duplicate', adminController.duplicateGame);
router.delete('/games/:gameId', adminController.deleteGame);

// Users
router.get('/users', adminController.listUsers);
router.post('/users', requireRole('ADMIN'), adminController.createUser);
router.patch('/users/:userId', requireRole('ADMIN'), adminController.updateUser);

// Topics
router.post('/topics', requireRole('ADMIN'), adminController.createTopic);
router.put('/topics/:topicId', requireRole('ADMIN'), adminController.updateTopic);
router.delete('/topics/:topicId', requireRole('ADMIN'), adminController.deleteTopic);

// Quizzes & Questions
router.post('/quizzes', adminController.createQuiz);
router.post('/quizzes/:quizId/duplicate', adminController.duplicateQuiz);
router.delete('/quizzes/:quizId', adminController.deleteQuiz);
router.post('/questions', adminController.createQuestion);

// Submission Review, Overrides & Reports
router.patch('/game-submissions/:submissionId', adminController.reviewGameSubmission);
router.patch('/quiz-attempts/:attemptId', adminController.reviewQuizAttempt);
router.get('/reports', adminController.getOverviewReports);
router.delete('/feedback/:feedbackId', requireRole('ADMIN'), adminController.deleteFeedback);

// Maintenance & Data Cleanup
router.post('/maintenance/reset-activity', requireRole('ADMIN'), adminController.resetStudentActivity);
router.post('/maintenance/clean-slate', requireRole('ADMIN'), adminController.cleanAppSlate);

module.exports = router;
