const pool = require('../db/pool');
const Topic = require('../models/Topic');
const DataStructure = require('../models/DataStructure');
const Algorithm = require('../models/Algorithm');
const Feedback = require('../models/Feedback');
const ProgressService = require('../services/ProgressService');

exports.getTopics = async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM topics ORDER BY topic_id ASC');
    res.json(rows.map((r) => Topic.fromRow(r).viewTopic()));
  } catch (err) {
    next(err);
  }
};

exports.getTopicDetails = async (req, res, next) => {
  try {
    const topicId = Number(req.params.topicId);
    const { rows: tRows } = await pool.query('SELECT * FROM topics WHERE topic_id = $1', [topicId]);
    if (tRows.length === 0) {
      return res.status(404).json({ error: 'Topic not found.' });
    }
    const topic = Topic.fromRow(tRows[0]);

    const [dsRes, algRes, quizRes] = await Promise.all([
      pool.query('SELECT * FROM data_structures WHERE topic_id = $1 ORDER BY structure_id ASC', [topicId]),
      pool.query('SELECT * FROM algorithms WHERE topic_id = $1 ORDER BY algorithm_id ASC', [topicId]),
      pool.query("SELECT * FROM quizzes WHERE topic_id = $1 AND mode = 'adventure' ORDER BY quiz_id ASC", [topicId]),
    ]);

    res.json({
      topic: topic.viewTopic(),
      dataStructures: dsRes.rows.map(DataStructure.fromRow),
      algorithms: algRes.rows.map(Algorithm.fromRow),
      quizzes: quizRes.rows.map((q) => ({ quizId: q.quiz_id, topicId: q.topic_id, title: q.title })),
    });
  } catch (err) {
    next(err);
  }
};

exports.getAllAlgorithms = async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM algorithms ORDER BY algorithm_id ASC');
    res.json(rows.map(Algorithm.fromRow));
  } catch (err) {
    next(err);
  }
};

exports.getProgress = async (req, res, next) => {
  try {
    const summary = await ProgressService.getStudentSummary(req.user.userId);
    res.json(summary);
  } catch (err) {
    next(err);
  }
};

exports.updateProgress = async (req, res, next) => {
  try {
    const { topicId, status, points } = req.body;
    if (points && Number(points) > 0) {
      await ProgressService.awardAdventurePoints(
        req.user.userId,
        Number(points),
        Number(topicId),
        status || 'IN_PROGRESS'
      );
      if (status === 'COMPLETED') {
        await ProgressService.awardBadge(
          req.user.userId,
          'QUEST_SCHOLAR',
          'Story Quest Scholar',
          'Completed an Adventure Story Quest topic.'
        );
      }
    } else if (status) {
      await ProgressService.updateTopicProgress(req.user.userId, Number(topicId), status);
    }
    const summary = await ProgressService.getStudentSummary(req.user.userId);
    res.json(summary);
  } catch (err) {
    next(err);
  }
};

exports.getAdventureLeaderboard = async (req, res, next) => {
  try {
    const leaderboard = await ProgressService.getAdventureLeaderboard(25);
    res.json(leaderboard);
  } catch (err) {
    next(err);
  }
};

exports.submitFeedback = async (req, res, next) => {
  try {
    const rating = Number(req.body.rating);
    const comment = (req.body.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO feedback (user_id, rating, comment)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [req.user.userId, rating, comment]
    );
    const fb = Feedback.fromRow(rows[0]);
    res.status(201).json(fb.submitFeedback());
  } catch (err) {
    next(err);
  }
};
