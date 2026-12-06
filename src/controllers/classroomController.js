const ClassroomService = require('../services/ClassroomService');
const GameService = require('../services/GameService');

exports.getMyClasses = async (req, res, next) => {
  try {
    const classes = await ClassroomService.getStudentClasses(req.user.userId);
    res.json(classes);
  } catch (err) {
    next(err);
  }
};

exports.joinClass = async (req, res, next) => {
  try {
    const { joinCode } = req.body;
    const classroom = await ClassroomService.joinClassByCode(req.user.userId, joinCode);
    res.json({ message: `Joined "${classroom.title}"!`, classroom });
  } catch (err) {
    next(err);
  }
};

exports.getClassLeaderboard = async (req, res, next) => {
  try {
    const classroomId = Number(req.params.classroomId);
    const data = await ClassroomService.getClassLeaderboard(classroomId);
    res.json(data);
  } catch (err) {
    next(err);
  }
};

exports.getAdventureGames = async (req, res, next) => {
  try {
    const games = await GameService.getAdventureGamesForStudent(req.user.userId);
    res.json(games);
  } catch (err) {
    next(err);
  }
};

exports.getClassroomGames = async (req, res, next) => {
  try {
    const games = await GameService.getClassroomGamesForStudent(req.user.userId);
    res.json(games);
  } catch (err) {
    next(err);
  }
};

exports.submitGame = async (req, res, next) => {
  try {
    const gameId = Number(req.params.gameId);
    const { answer } = req.body;
    const result = await GameService.evaluateSubmission(req.user.userId, gameId, answer);
    res.json(result);
  } catch (err) {
    next(err);
  }
};
