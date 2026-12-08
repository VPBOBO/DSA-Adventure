const _pool = require('../db/pool');
const _ClassroomService = require('../services/ClassroomService');
const pool = require('../db/pool');
const AuthService = require('../services/AuthService');
const ProgressService = require('../services/ProgressService');
const ClassroomService = require('../services/ClassroomService');
const GameService = require('../services/GameService');

// Classrooms and gradebook
exports.listClassrooms = async (req, res, next) => {
  try {
    const classes = await ClassroomService.getAllClassesForInstructor();
    res.json(classes);
  } catch (err) {
    next(err);
  }
};

exports.createClassroom = async (req, res, next) => {
  try {
    const { title, section, description, joinCode, missionWeight = 50, quizWeight = 50 } = req.body;
    const classroom = await ClassroomService.createClassroom(
      req.user.userId,
      title,
      section,
      description,
      joinCode,
      missionWeight,
      quizWeight
    );
    res.status(201).json(classroom);
  } catch (err) {
    next(err);
  }
};

exports.updateClassroomWeights = async (req, res, next) => {
  try {
    const classroomId = Number(req.params.classroomId);
    const { missionWeight, quizWeight } = req.body;
    const updated = await ClassroomService.updateClassroomWeights(classroomId, missionWeight, quizWeight);
    res.json(updated);
  } catch (err) {
    next(err);
  }
};

exports.deleteClassroom = async (req, res, next) => {
  try {
    const classroomId = Number(req.params.classroomId);
    await _pool.query('DELETE FROM classrooms WHERE classroom_id = $1', [classroomId]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
};

exports.getClassroomGradebook = async (req, res, next) => {
  try {
    const classroomId = Number(req.params.classroomId);
    const gradebook = await _ClassroomService.getClassroomGradebook(classroomId);
    res.json(gradebook);
  } catch (err) {
    next(err);
  }
};

exports.exportClassroomGradebookCsv = async (req, res, next) => {
  try {
    const classroomId = Number(req.params.classroomId);
    const { filename, csv } = await ClassroomService.exportGradebookCsv(classroomId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

// Games (classroom and practice)
exports.listGames = async (req, res, next) => {
  try {
    const isInstructor = req.user?.role === 'INSTRUCTOR';
    const { rows } = await _pool.query(
      `SELECT g.*, c.title AS classroom_title, c.join_code, t.title AS topic_title,
              (SELECT COUNT(*)::int FROM game_submissions gs WHERE gs.game_id = g.game_id AND gs.is_correct = TRUE) AS clear_count
       FROM games g
       LEFT JOIN classrooms c ON c.classroom_id = g.classroom_id
       JOIN topics t ON t.topic_id = g.topic_id
       ${isInstructor ? "WHERE g.mode = 'classroom' AND c.instructor_id = $1" : ''}
       ORDER BY g.game_id DESC`,
      isInstructor ? [req.user.userId] : []
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.createGame = async (req, res, next) => {
  try {
    const game = await GameService.createGame(req.body);
    res.status(201).json(game);
  } catch (err) {
    next(err);
  }
};

exports.deleteGame = async (req, res, next) => {
  try {
    const gameId = Number(req.params.gameId);
    await _pool.query('DELETE FROM games WHERE game_id = $1', [gameId]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
};

// Users
exports.listUsers = async (req, res, next) => {
  try {
    const { rows } = await _pool.query(
      'SELECT user_id, name, username, role, is_active, adventure_points, classroom_points FROM users ORDER BY user_id ASC'
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.createUser = async (req, res, next) => {
  try {
    const { name, username, password, role = 'STUDENT', isActive = true } = req.body;
    if (!name || !username || !password) {
      return res.status(400).json({ error: 'Name, username, and password are required.' });
    }
    const cleanRole = ['ADMIN', 'INSTRUCTOR', 'STUDENT'].includes(String(role || 'STUDENT').trim().toUpperCase()) ? String(role || 'STUDENT').trim().toUpperCase() : 'STUDENT';
    const cleanUsername = username.trim().toLowerCase();
    const passwordHash = await AuthService.hashPassword(password);
    const { rows } = await _pool.query(
      `INSERT INTO users (name, username, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING user_id, name, username, role, is_active`,
      [name.trim(), cleanUsername, passwordHash, cleanRole, Boolean(isActive)]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Username already exists.' });
    next(err);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const userId = Number(req.params.userId);
    const { name, role, isActive } = req.body;
    const upperRole = role ? String(role).trim().toUpperCase() : null;
    const cleanRole = upperRole && ['ADMIN', 'INSTRUCTOR', 'STUDENT'].includes(upperRole) ? upperRole : null;
    const { rows } = await _pool.query(
      `UPDATE users
       SET name = COALESCE($1, name),
           role = COALESCE($2, role),
           is_active = COALESCE($3, is_active)
       WHERE user_id = $4
       RETURNING user_id, name, username, role, is_active`,
      [name ?? null, cleanRole, typeof isActive === 'boolean' ? isActive : null, userId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'User not found.' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};

// Topics
exports.createTopic = async (req, res, next) => {
  try {
    const { title, description } = req.body;
    if (!title || !description) {
      return res.status(400).json({ error: 'Topic title and description are required.' });
    }
    const { rows } = await _pool.query(
      'INSERT INTO topics (title, description) VALUES ($1, $2) RETURNING *',
      [title.trim(), description.trim()]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
};

exports.updateTopic = async (req, res, next) => {
  try {
    const topicId = Number(req.params.topicId);
    const { title, description } = req.body;
    const { rows } = await _pool.query(
      `UPDATE topics
       SET title = COALESCE($1, title),
           description = COALESCE($2, description)
       WHERE topic_id = $3
       RETURNING *`,
      [title ?? null, description ?? null, topicId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Topic not found.' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};

exports.deleteTopic = async (req, res, next) => {
  try {
    const topicId = Number(req.params.topicId);
    const { rowCount } = await _pool.query('DELETE FROM topics WHERE topic_id = $1', [topicId]);
    if (rowCount === 0) return res.status(404).json({ error: 'Topic not found.' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
};

// Quizzes and questions
exports.createQuiz = async (req, res, next) => {
  try {
    const {
      topicId,
      title,
      mode = 'classroom',
      classroomId = null,
      maxPoints = 100,
      gradingPolicy = 'best',
      dueAt = null,
    } = req.body;

    if (!topicId || !title) {
      return res.status(400).json({ error: 'Topic and quiz title are required.' });
    }
    const cleanMode = mode === 'adventure' ? 'adventure' : 'classroom';
    if (cleanMode === 'classroom' && !classroomId) {
      return res.status(400).json({ error: 'Target classroom is required for a Course Quiz.' });
    }
    const validPolicies = ['best', 'latest', 'first'];
    const cleanPolicy = validPolicies.includes(gradingPolicy) ? gradingPolicy : 'best';

    const { rows } = await _pool.query(
      `INSERT INTO quizzes (topic_id, mode, classroom_id, title, max_points, grading_policy, due_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        Number(topicId),
        cleanMode,
        cleanMode === 'classroom' ? Number(classroomId) : null,
        title.trim(),
        Number(maxPoints) || 100,
        cleanPolicy,
        dueAt && String(dueAt).trim() ? new Date(dueAt) : null,
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
};

exports.deleteQuiz = async (req, res, next) => {
  try {
    const quizId = Number(req.params.quizId);
    await _pool.query('DELETE FROM quizzes WHERE quiz_id = $1', [quizId]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
};

exports.createQuestion = async (req, res, next) => {
  try {
    const { quizId, questionText, correctAnswer, optionsText } = req.body;
    if (!quizId || !questionText || !correctAnswer) {
      return res.status(400).json({ error: 'Quiz, question text, and correct answer are required.' });
    }
    let optionsJson = null;
    if (optionsText && optionsText.trim()) {
      const parsed = optionsText.split(',').map((s) => s.trim()).filter(Boolean);
      if (parsed.length >= 2) optionsJson = JSON.stringify(parsed);
    }

    const { rows } = await _pool.query(
      'INSERT INTO questions (quiz_id, question_text, options_json, correct_answer) VALUES ($1, $2, $3, $4) RETURNING *',
      [Number(quizId), questionText.trim(), optionsJson, correctAnswer.trim()]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
};

// Submission review, overrides, and reports
exports.reviewGameSubmission = async (req, res, next) => {
  try {
    const submissionId = Number(req.params.submissionId);
    const { overrideScore, instructorNote } = req.body;
    const cleanScore =
      overrideScore === '' || overrideScore === null || overrideScore === undefined
        ? null
        : Number(overrideScore);

    const { rows } = await _pool.query(
      `UPDATE game_submissions
       SET instructor_override_score = $1,
           instructor_note = $2
       WHERE submission_id = $3
       RETURNING *`,
      [cleanScore, instructorNote ?? null, submissionId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Game submission not found.' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};

exports.reviewQuizAttempt = async (req, res, next) => {
  try {
    const attemptId = Number(req.params.attemptId);
    const { overrideScore, instructorNote } = req.body;
    const cleanScore =
      overrideScore === '' || overrideScore === null || overrideScore === undefined
        ? null
        : Number(overrideScore);

    const { rows } = await _pool.query(
      `UPDATE quiz_attempts
       SET instructor_override_score = $1,
           instructor_note = $2
       WHERE attempt_id = $3
       RETURNING *`,
      [cleanScore, instructorNote ?? null, attemptId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Quiz attempt not found.' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
};

exports.getOverviewReports = async (req, res, next) => {
  try {
    const [attemptsRes, gameSubsRes, progressRes, feedbackRes] = await Promise.all([
      _pool.query(
        `SELECT qa.attempt_id, qa.classroom_id, u.name AS student_name, u.username, q.title AS quiz_title, q.mode,
                c.title AS classroom_title, c.section, qa.score, qa.instructor_override_score, qa.instructor_note, qa.date_taken
         FROM quiz_attempts qa
         JOIN users u ON u.user_id = qa.user_id
         JOIN quizzes q ON q.quiz_id = qa.quiz_id
         LEFT JOIN classrooms c ON c.classroom_id = qa.classroom_id
         ORDER BY qa.date_taken DESC LIMIT 25`
      ),
      _pool.query(
        `SELECT gs.submission_id, gs.classroom_id, u.name AS student_name, g.title AS game_title, g.mode, g.max_points,
                c.title AS classroom_title, c.section, gs.student_answer, gs.is_correct, gs.score,
                gs.instructor_override_score, gs.instructor_note, gs.points_awarded, gs.submitted_at
         FROM game_submissions gs
         JOIN users u ON u.user_id = gs.user_id
         JOIN games g ON g.game_id = gs.game_id
         LEFT JOIN classrooms c ON c.classroom_id = gs.classroom_id
         ORDER BY gs.submitted_at DESC LIMIT 25`
      ),
      _pool.query(
        `SELECT u.user_id, u.name, u.username, u.adventure_points, u.classroom_points,
                COUNT(CASE WHEN p.status = 'COMPLETED' THEN 1 END)::int AS completed_topics
         FROM users u
         LEFT JOIN progress p ON p.user_id = u.user_id
         WHERE u.role = 'STUDENT'
         GROUP BY u.user_id, u.name, u.username, u.adventure_points, u.classroom_points
         ORDER BY u.classroom_points DESC, u.adventure_points DESC`
      ),
      _pool.query(
        `SELECT f.feedback_id, u.name, u.username, f.rating, f.comment
         FROM feedback f
         JOIN users u ON u.user_id = f.user_id
         ORDER BY f.feedback_id DESC`
      ),
    ]);

    const studentProgress = progressRes.rows.map((s) => ({
      ...s,
      adventureRank: ProgressService.deriveAdventureLevel(s.adventure_points),
      classroomRank: ProgressService.deriveClassroomLevel(s.classroom_points),
    }));

    res.json({
      attempts: attemptsRes.rows,
      gameSubmissions: gameSubsRes.rows,
      studentProgress,
      feedback: feedbackRes.rows,
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteFeedback = async (req, res, next) => {
  try {
    const feedbackId = Number(req.params.feedbackId);
    await _pool.query('DELETE FROM feedback WHERE feedback_id = $1', [feedbackId]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
};

// Maintenance and cleanup
exports.resetStudentActivity = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM game_submissions');
    await client.query('DELETE FROM quiz_attempts');
    await client.query('DELETE FROM adventure_badges');
    await client.query('DELETE FROM progress');
    await client.query('DELETE FROM feedback');
    await client.query('UPDATE class_enrollments SET classroom_points = 0');
    await client.query('UPDATE users SET adventure_points = 0, classroom_points = 0');
    await client.query('COMMIT');
    res.json({
      message: 'All student progress, submissions, attempts, badges, and XP have been reset to zero.',
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

exports.cleanAppSlate = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM game_submissions');
    await client.query('DELETE FROM quiz_attempts');
    await client.query('DELETE FROM adventure_badges');
    await client.query('DELETE FROM progress');
    await client.query('DELETE FROM feedback');
    await client.query('DELETE FROM class_enrollments');
    await client.query("DELETE FROM games WHERE mode = 'classroom'");
    await client.query("DELETE FROM quizzes WHERE mode = 'classroom'");
    await client.query('DELETE FROM classrooms');
    await client.query("DELETE FROM users WHERE role = 'STUDENT'");
    await client.query('UPDATE users SET adventure_points = 0, classroom_points = 0');
    await client.query('COMMIT');
    res.json({
      message: 'Demo students, classrooms, and coursework removed; curriculum and admin accounts kept.',
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

exports.enrollStudentInClassroom = async (req, res, next) => {
  try {
    const classroomId = Number(req.params.classroomId);
    const rawIds = Array.isArray(req.body.userIds)
      ? req.body.userIds
      : req.body.userId !== undefined
      ? [req.body.userId]
      : [];
    const ids = Array.from(new Set(rawIds.map(Number).filter((id) => Number.isInteger(id) && id > 0)));

    if (!classroomId || ids.length === 0) {
      return res.status(400).json({ error: 'Classroom ID and at least one Student ID are required.' });
    }

    const { rows: userRows } = await _pool.query(
      "SELECT user_id, name FROM users WHERE user_id = ANY($1::int[]) AND role = 'STUDENT'",
      [ids]
    );
    if (userRows.length === 0) {
      return res.status(404).json({ error: 'No matching student accounts found.' });
    }

    for (const u of userRows) {
      await _pool.query(
        `INSERT INTO class_enrollments (classroom_id, user_id, classroom_points)
         VALUES ($1, $2, 0)
         ON CONFLICT (classroom_id, user_id) DO NOTHING`,
        [classroomId, u.user_id]
      );
    }

    const msg =
      userRows.length === 1
        ? `Enrolled ${userRows[0].name} into the classroom.`
        : `Enrolled ${userRows.length} students into the classroom.`;
    res.json({ message: msg, enrolledCount: userRows.length });
  } catch (err) {
    next(err);
  }
};

exports.getClassroomsOverview = async (req, res, next) => {
  try {
    const { rows: classes } = await _pool.query(
      `SELECT c.*, u.name AS instructor_name
       FROM classrooms c
       JOIN users u ON u.user_id = c.instructor_id
       ORDER BY c.classroom_id DESC`
    );

    const overview = await Promise.all(
      classes.map(async (c) => {
        const gb = await _ClassroomService.getClassroomGradebook(c.classroom_id);
        const students = gb.students || gb.rows || [];
        const graded = students.filter((s) => s.overallGrade !== null && s.overallGrade !== undefined);
        const classAverage =
          graded.length > 0
            ? Number((graded.reduce((sum, s) => sum + Number(s.overallGrade), 0) / graded.length).toFixed(1))
            : null;

        return {
          classroomId: c.classroom_id,
          title: c.title,
          section: c.section,
          joinCode: c.join_code,
          missionWeight: c.mission_weight,
          quizWeight: c.quiz_weight,
          instructorName: c.instructor_name,
          enrolledCount: students.length,
          gradedCount: graded.length,
          missionCount: (gb.games || []).length,
          quizCount: (gb.quizzes || []).length,
          classAverage,
          topStudent: graded.length > 0 ? { name: graded[0].name, overallGrade: graded[0].overallGrade } : null,
        };
      })
    );

    res.json(overview);
  } catch (err) {
    next(err);
  }
};

exports.removeStudentFromClassroom = async (req, res, next) => {
  try {
    const classroomId = Number(req.params.classroomId);
    const userId = Number(req.params.userId);
    if (!classroomId || !userId) {
      return res.status(400).json({ error: 'Classroom ID and Student ID are required.' });
    }
    await _pool.query(
      'DELETE FROM class_enrollments WHERE classroom_id = $1 AND user_id = $2',
      [classroomId, userId]
    );
    res.json({ message: 'Student removed from classroom.' });
  } catch (err) {
    next(err);
  }
};

// Role-aware scoping wrappers for Instructor vs. System Admin
const _origListClassrooms = exports.listClassrooms;
exports.listClassrooms = async (req, res, next) => {
  if (req.user?.role === 'INSTRUCTOR') {
    try {
      const { rows } = await _pool.query(
        `SELECT c.*, u.name AS instructor_name,
                (SELECT COUNT(*)::int FROM class_enrollments ce WHERE ce.classroom_id = c.classroom_id) AS student_count
         FROM classrooms c
         JOIN users u ON u.user_id = c.instructor_id
         WHERE c.instructor_id = $1
         ORDER BY c.classroom_id DESC`,
        [req.user.userId]
      );
      return res.json(rows.map((r) => ({
        ...r,
        classroomId: r.classroom_id,
        instructorId: r.instructor_id,
        instructorName: r.instructor_name,
        joinCode: r.join_code,
        missionWeight: r.mission_weight,
        quizWeight: r.quiz_weight,
        studentCount: r.student_count,
      })));
    } catch (err) {
      return next(err);
    }
  }
  return _origListClassrooms(req, res, next);
};

if (exports.getClassroomsOverview) {
  const _origOverview = exports.getClassroomsOverview;
  exports.getClassroomsOverview = async (req, res, next) => {
    if (req.user?.role === 'INSTRUCTOR') {
      try {
        const { rows: classes } = await _pool.query(
          `SELECT c.*, u.name AS instructor_name
           FROM classrooms c
           JOIN users u ON u.user_id = c.instructor_id
           WHERE c.instructor_id = $1
           ORDER BY c.classroom_id DESC`,
          [req.user.userId]
        );
        const overview = await Promise.all(
          classes.map(async (c) => {
            const gb = await _ClassroomService.getClassroomGradebook(c.classroom_id);
            const students = gb.students || gb.rows || [];
            const graded = students.filter((s) => s.overallGrade !== null && s.overallGrade !== undefined);
            const classAverage =
              graded.length > 0
                ? Number((graded.reduce((sum, s) => sum + Number(s.overallGrade), 0) / graded.length).toFixed(1))
                : null;
            return {
              classroomId: c.classroom_id,
              title: c.title,
              section: c.section,
              joinCode: c.join_code,
              missionWeight: c.mission_weight,
              quizWeight: c.quiz_weight,
              instructorName: c.instructor_name,
              enrolledCount: students.length,
              gradedCount: graded.length,
              missionCount: (gb.games || []).length,
              quizCount: (gb.quizzes || []).length,
              classAverage,
              topStudent: graded.length > 0 ? { name: graded[0].name, overallGrade: graded[0].overallGrade } : null,
            };
          })
        );
        return res.json(overview);
      } catch (err) {
        return next(err);
      }
    }
    return _origOverview(req, res, next);
  };
}

const _origListUsers = exports.listUsers;
exports.listUsers = async (req, res, next) => {
  if (req.user?.role === 'INSTRUCTOR') {
    try {
      const { rows } = await _pool.query(
        "SELECT user_id, name, username, role, is_active FROM users WHERE role = 'STUDENT' AND is_active = TRUE ORDER BY name ASC"
      );
      return res.json(rows.map((u) => ({
        userId: u.user_id,
        name: u.name,
        username: u.username,
        role: u.role,
        isActive: u.is_active,
      })));
    } catch (err) {
      return next(err);
    }
  }
  return _origListUsers(req, res, next);
};

const _origGetReports = exports.getOverviewReports;
exports.getOverviewReports = async (req, res, next) => {
  if (req.user?.role === 'INSTRUCTOR') {
    try {
      const [subRes, attRes] = await Promise.all([
        _pool.query(
          `SELECT gs.*, g.title AS game_title, g.max_points, u.name AS student_name, u.username, c.title AS classroom_title, c.section
           FROM game_submissions gs
           JOIN games g ON g.game_id = gs.game_id
           JOIN classrooms c ON c.classroom_id = gs.classroom_id
           JOIN users u ON u.user_id = gs.user_id
           WHERE c.instructor_id = $1
           ORDER BY gs.submitted_at DESC LIMIT 200`,
          [req.user.userId]
        ),
        _pool.query(
          `SELECT qa.*, q.title AS quiz_title, q.max_points, u.name AS student_name, u.username, c.title AS classroom_title, c.section
           FROM quiz_attempts qa
           JOIN quizzes q ON q.quiz_id = qa.quiz_id
           JOIN classrooms c ON c.classroom_id = qa.classroom_id
           JOIN users u ON u.user_id = qa.user_id
           WHERE c.instructor_id = $1
           ORDER BY qa.date_taken DESC LIMIT 200`,
          [req.user.userId]
        ),
      ]);
      return res.json({
        studentProgress: [],
        gameSubmissions: subRes.rows,
        attempts: attRes.rows,
        quizAttempts: attRes.rows,
        feedback: [],
      });
    } catch (err) {
      return next(err);
    }
  }
  return _origGetReports(req, res, next);
};


// Ownership helper & duplicateQuiz endpoint
function parsePositiveInt(val) {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function assertInstructorOwnsClassroom(req, classroomId) {
  const cid = parsePositiveInt(classroomId);
  if (!cid) {
    throw Object.assign(new Error('A valid classroom ID is required.'), { status: 400 });
  }
  if (req.user?.role !== 'INSTRUCTOR') return;
  const { rows } = await _pool.query(
    'SELECT 1 FROM classrooms WHERE classroom_id = $1 AND instructor_id = $2',
    [cid, req.user.userId]
  );
  if (rows.length === 0) {
    throw Object.assign(new Error('You do not have permission to access or modify this classroom.'), { status: 403 });
  }
}

exports.duplicateQuiz = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const sourceQuizId = Number(req.params.quizId);
    const targetClassroomId = Number(req.body.classroomId);
    if (!sourceQuizId || !targetClassroomId) {
      return res.status(400).json({ error: 'Source quiz ID and target classroom ID are required.' });
    }
    await assertInstructorOwnsClassroom(req, targetClassroomId);

    const { rows: srcRows } = await client.query('SELECT * FROM quizzes WHERE quiz_id = $1', [sourceQuizId]);
    if (srcRows.length === 0) return res.status(404).json({ error: 'Source quiz not found.' });
    const src = srcRows[0];
    if (req.user?.role === 'INSTRUCTOR' && src.classroom_id) {
      await assertInstructorOwnsClassroom(req, src.classroom_id);
    }

    await client.query('BEGIN');
    const newTitle = (req.body.title && String(req.body.title).trim()) || src.title;
    const { rows: createdRows } = await client.query(
      `INSERT INTO quizzes (topic_id, mode, classroom_id, title, max_points, grading_policy, due_at)
       VALUES ($1, 'classroom', $2, $3, $4, $5, $6)
       RETURNING *`,
      [src.topic_id, targetClassroomId, newTitle, src.max_points, src.grading_policy, src.due_at]
    );
    const newQuiz = createdRows[0];

    const { rows: qRows } = await client.query(
      'SELECT question_text, options_json, correct_answer FROM questions WHERE quiz_id = $1 ORDER BY question_id ASC',
      [sourceQuizId]
    );
    for (const q of qRows) {
      await client.query(
        'INSERT INTO questions (quiz_id, question_text, options_json, correct_answer) VALUES ($1, $2, $3, $4)',
        [newQuiz.quiz_id, q.question_text, q.options_json ? JSON.stringify(q.options_json) : null, q.correct_answer]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ ...newQuiz, copiedQuestions: qRows.length });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// Wrap classroom, mission, quiz, and review handlers with Instructor ownership checks
const _origUpdateWeights = exports.updateClassroomWeights;
exports.updateClassroomWeights = async (req, res, next) => {
  try {
    await assertInstructorOwnsClassroom(req, req.params.classroomId);
    return _origUpdateWeights(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origDeleteClassroom = exports.deleteClassroom;
exports.deleteClassroom = async (req, res, next) => {
  try {
    await assertInstructorOwnsClassroom(req, req.params.classroomId);
    return _origDeleteClassroom(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origGetGradebook = exports.getClassroomGradebook;
exports.getClassroomGradebook = async (req, res, next) => {
  try {
    await assertInstructorOwnsClassroom(req, req.params.classroomId);
    return _origGetGradebook(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origExportCsv = exports.exportClassroomGradebookCsv;
exports.exportClassroomGradebookCsv = async (req, res, next) => {
  try {
    await assertInstructorOwnsClassroom(req, req.params.classroomId);
    return _origExportCsv(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origEnrollStudent = exports.enrollStudentInClassroom;
exports.enrollStudentInClassroom = async (req, res, next) => {
  try {
    await assertInstructorOwnsClassroom(req, req.params.classroomId);
    return _origEnrollStudent(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origRemoveStudent = exports.removeStudentFromClassroom;
exports.removeStudentFromClassroom = async (req, res, next) => {
  try {
    await assertInstructorOwnsClassroom(req, req.params.classroomId);
    return _origRemoveStudent(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origCreateGame = exports.createGame;
exports.createGame = async (req, res, next) => {
  try {
    if (req.user?.role === 'INSTRUCTOR') {
      req.body.mode = 'classroom';
      await assertInstructorOwnsClassroom(req, req.body.classroomId);
    }
    return _origCreateGame(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origDeleteGame = exports.deleteGame;
exports.deleteGame = async (req, res, next) => {
  try {
    if (req.user?.role === 'INSTRUCTOR') {
      const { rows } = await _pool.query(
        `SELECT 1 FROM games g JOIN classrooms c ON c.classroom_id = g.classroom_id
         WHERE g.game_id = $1 AND c.instructor_id = $2`,
        [Number(req.params.gameId), req.user.userId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('You do not have permission to delete this game.'), { status: 403 });
      }
    }
    return _origDeleteGame(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origCreateQuiz = exports.createQuiz;
exports.createQuiz = async (req, res, next) => {
  try {
    if (req.user?.role === 'INSTRUCTOR') {
      req.body.mode = 'classroom';
      await assertInstructorOwnsClassroom(req, req.body.classroomId);
    }
    return _origCreateQuiz(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origDeleteQuiz = exports.deleteQuiz;
exports.deleteQuiz = async (req, res, next) => {
  try {
    if (req.user?.role === 'INSTRUCTOR') {
      const { rows } = await _pool.query(
        `SELECT 1 FROM quizzes q JOIN classrooms c ON c.classroom_id = q.classroom_id
         WHERE q.quiz_id = $1 AND c.instructor_id = $2`,
        [Number(req.params.quizId), req.user.userId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('You do not have permission to delete this quiz.'), { status: 403 });
      }
    }
    return _origDeleteQuiz(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origCreateQuestion = exports.createQuestion;
exports.createQuestion = async (req, res, next) => {
  try {
    if (req.user?.role === 'INSTRUCTOR') {
      const { rows } = await _pool.query(
        `SELECT 1 FROM quizzes q JOIN classrooms c ON c.classroom_id = q.classroom_id
         WHERE q.quiz_id = $1 AND c.instructor_id = $2`,
        [Number(req.body.quizId), req.user.userId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('You do not have permission to modify this quiz.'), { status: 403 });
      }
    }
    return _origCreateQuestion(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origReviewGameSub = exports.reviewGameSubmission;
exports.reviewGameSubmission = async (req, res, next) => {
  try {
    if (req.user?.role === 'INSTRUCTOR') {
      const { rows } = await _pool.query(
        `SELECT 1 FROM game_submissions gs JOIN classrooms c ON c.classroom_id = gs.classroom_id
         WHERE gs.submission_id = $1 AND c.instructor_id = $2`,
        [Number(req.params.submissionId), req.user.userId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('You do not have permission to review this submission.'), { status: 403 });
      }
    }
    return _origReviewGameSub(req, res, next);
  } catch (err) {
    return next(err);
  }
};

const _origReviewQuizAtt = exports.reviewQuizAttempt;
exports.reviewQuizAttempt = async (req, res, next) => {
  try {
    if (req.user?.role === 'INSTRUCTOR') {
      const { rows } = await _pool.query(
        `SELECT 1 FROM quiz_attempts qa JOIN classrooms c ON c.classroom_id = qa.classroom_id
         WHERE qa.attempt_id = $1 AND c.instructor_id = $2`,
        [Number(req.params.attemptId), req.user.userId]
      );
      if (rows.length === 0) {
        throw Object.assign(new Error('You do not have permission to review this attempt.'), { status: 403 });
      }
    }
    return _origReviewQuizAtt(req, res, next);
  } catch (err) {
    return next(err);
  }
};


exports.duplicateGame = async (req, res, next) => {
  try {
    const sourceGameId = parsePositiveInt(req.params.gameId);
    const targetClassroomId = parsePositiveInt(req.body.classroomId);
    if (!sourceGameId || !targetClassroomId) {
      return res.status(400).json({ error: 'Valid source game ID and target classroom ID are required.' });
    }
    await assertInstructorOwnsClassroom(req, targetClassroomId);

    const { rows: srcRows } = await _pool.query('SELECT * FROM games WHERE game_id = $1', [sourceGameId]);
    if (srcRows.length === 0) return res.status(404).json({ error: 'Source game not found.' });
    const src = srcRows[0];
    if (req.user?.role === 'INSTRUCTOR' && src.classroom_id) {
      await assertInstructorOwnsClassroom(req, src.classroom_id);
    }

    const newTitle = (req.body.title && String(req.body.title).trim()) || src.title;
    const { rows: createdRows } = await _pool.query(
      `INSERT INTO games (
         topic_id, mode, classroom_id, title, game_type, algorithm_name,
         dataset_json, target_value, points_reward, max_points, grading_policy, prompt_text, due_at
       )
       VALUES ($1, 'classroom', $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        src.topic_id,
        targetClassroomId,
        newTitle,
        src.game_type,
        src.algorithm_name,
        JSON.stringify(src.dataset_json ?? []),
        src.target_value,
        src.points_reward,
        src.max_points,
        src.grading_policy,
        src.prompt_text,
        src.due_at,
      ]
    );
    res.status(201).json(createdRows[0]);
  } catch (err) {
    next(err);
  }
};
