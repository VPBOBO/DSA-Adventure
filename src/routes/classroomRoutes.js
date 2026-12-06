const express = require('express');
const router = express.Router();
const classroomController = require('../controllers/classroomController');
const { requireAuth } = require('../middleware/authMiddleware');

router.get('/classes/me', requireAuth, classroomController.getMyClasses);
router.post('/classes/join', requireAuth, classroomController.joinClass);
router.get('/classes/:classroomId/leaderboard', requireAuth, classroomController.getClassLeaderboard);

router.get('/games/adventure', requireAuth, classroomController.getAdventureGames);
router.get('/games/classroom', requireAuth, classroomController.getClassroomGames);
router.get('/games/me', requireAuth, classroomController.getClassroomGames);
router.post('/games/:gameId/submit', requireAuth, classroomController.submitGame);

module.exports = router;
