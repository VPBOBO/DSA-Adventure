const pool = require('../db/pool');
const QuizService = require('../services/QuizService');

exports.listQuizzes = async (req, res, next) => {
  try {
    const modeFilter = req.query.mode;

    if (modeFilter === 'classroom') {
      const { rows } = await pool.query(
        `SELECT q.quiz_id, q.topic_id, q.mode, q.classroom_id, q.title, q.max_points, q.grading_policy, q.due_at,
                t.title AS topic_title, c.title AS classroom_title, c.join_code,
                (SELECT COUNT(*)::int FROM questions qs WHERE qs.quiz_id = q.quiz_id) AS question_count,
                (
                  SELECT MAX(COALESCE(qa.instructor_override_score, qa.score))
                  FROM quiz_attempts qa
                  WHERE qa.quiz_id = q.quiz_id AND qa.user_id = $1
                ) AS best_score,
                (
                  SELECT qa.instructor_note
                  FROM quiz_attempts qa
                  WHERE qa.quiz_id = q.quiz_id AND qa.user_id = $1 AND qa.instructor_note IS NOT NULL AND qa.instructor_note <> ''
                  ORDER BY qa.date_taken DESC LIMIT 1
                ) AS latest_instructor_note
         FROM quizzes q
         JOIN topics t ON t.topic_id = q.topic_id
         JOIN classrooms c ON c.classroom_id = q.classroom_id
         JOIN class_enrollments ce ON ce.classroom_id = c.classroom_id AND ce.user_id = $1
         WHERE q.mode = 'classroom'
         ORDER BY q.quiz_id ASC`,
        [req.user.userId]
      );
      return res.json(rows);
    }

    if (modeFilter === 'adventure') {
      const { rows } = await pool.query(
        `SELECT q.quiz_id, q.topic_id, q.mode, q.classroom_id, q.title, q.max_points, q.grading_policy, q.due_at,
                t.title AS topic_title,
                (SELECT COUNT(*)::int FROM questions qs WHERE qs.quiz_id = q.quiz_id) AS question_count,
                (
                  SELECT MAX(qa.score)
                  FROM quiz_attempts qa
                  WHERE qa.quiz_id = q.quiz_id AND qa.user_id = $1
                ) AS best_score
         FROM quizzes q
         JOIN topics t ON t.topic_id = q.topic_id
         WHERE q.mode = 'adventure'
         ORDER BY q.quiz_id ASC`,
        [req.user.userId]
      );
      return res.json(rows);
    }

    // All quizzes (used by Instructor console)
    const { rows } = await pool.query(
      `SELECT q.quiz_id, q.topic_id, q.mode, q.classroom_id, q.title, q.max_points, q.grading_policy, q.due_at,
              t.title AS topic_title, c.title AS classroom_title, c.join_code,
              (SELECT COUNT(*)::int FROM questions qs WHERE qs.quiz_id = q.quiz_id) AS question_count
       FROM quizzes q
       JOIN topics t ON t.topic_id = q.topic_id
       LEFT JOIN classrooms c ON c.classroom_id = q.classroom_id
       ORDER BY q.quiz_id DESC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.getQuiz = async (req, res, next) => {
  try {
    const quizId = Number(req.params.quizId);
    const includeAnswers = req.user.role === 'ADMIN';
    const data = await QuizService.loadQuizWithQuestions(quizId, includeAnswers);
    res.json(data);
  } catch (err) {
    next(err);
  }
};

exports.submitQuiz = async (req, res, next) => {
  try {
    const quizId = Number(req.params.quizId);
    const { answers } = req.body;
    const result = await QuizService.gradeAndSaveAttempt(req.user.userId, quizId, answers);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.getMyAttempts = async (req, res, next) => {
  try {
    const modeFilter = req.query.mode;
    const params = [req.user.userId];
    let modeClause = '';
    if (modeFilter === 'adventure' || modeFilter === 'classroom') {
      params.push(modeFilter);
      modeClause = 'AND qa.mode = $2';
    }

    const { rows } = await pool.query(
      `SELECT qa.attempt_id, qa.quiz_id, qa.mode, qa.classroom_id, q.title AS quiz_title,
              qa.score, qa.points_awarded, qa.instructor_override_score, qa.instructor_note, qa.date_taken,
              c.title AS classroom_title
       FROM quiz_attempts qa
       JOIN quizzes q ON q.quiz_id = qa.quiz_id
       LEFT JOIN classrooms c ON c.classroom_id = qa.classroom_id
       WHERE qa.user_id = $1 ${modeClause}
       ORDER BY qa.date_taken DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};
