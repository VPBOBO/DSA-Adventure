const crypto = require('crypto');
const pool = require('../db/pool');
const Classroom = require('../models/Classroom');
const ProgressService = require('./ProgressService');

class ClassroomService {
  static generateJoinCode() {
    return 'DSA-' + crypto.randomBytes(2).toString('hex').toUpperCase();
  }

  static async createClassroom(
    instructorId,
    title,
    section = 'General',
    description = '',
    customCode = '',
    missionWeight = 50,
    quizWeight = 50
  ) {
    if (!title || !title.trim()) {
      throw Object.assign(new Error('Classroom title is required.'), { status: 400 });
    }
    const joinCode =
      customCode && customCode.trim() ? customCode.trim().toUpperCase() : this.generateJoinCode();

    const mWeight = Math.max(0, Math.min(100, Number(missionWeight ?? 50)));
    const qWeight = Math.max(0, Math.min(100, Number(quizWeight ?? 50)));
    if (mWeight + qWeight === 0) {
      throw Object.assign(new Error('Mission weight and Quiz weight cannot both be 0.'), { status: 400 });
    }

    try {
      const { rows } = await pool.query(
        `INSERT INTO classrooms (instructor_id, title, section, join_code, description, mission_weight, quiz_weight)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [instructorId, title.trim(), (section || 'General').trim(), joinCode, (description || '').trim(), mWeight, qWeight]
      );
      return Classroom.fromRow(rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        throw Object.assign(new Error('That Class Join Code is already in use. Choose another code.'), { status: 409 });
      }
      throw err;
    }
  }

  static async updateClassroomWeights(classroomId, missionWeight, quizWeight) {
    const mWeight = Math.max(0, Math.min(100, Number(missionWeight)));
    const qWeight = Math.max(0, Math.min(100, Number(quizWeight)));
    if (mWeight + qWeight === 0) {
      throw Object.assign(new Error('Mission weight and Quiz weight cannot both be 0.'), { status: 400 });
    }
    const { rows } = await pool.query(
      `UPDATE classrooms
       SET mission_weight = $1, quiz_weight = $2
       WHERE classroom_id = $3
       RETURNING *`,
      [mWeight, qWeight, classroomId]
    );
    if (rows.length === 0) {
      throw Object.assign(new Error('Classroom not found.'), { status: 404 });
    }
    return Classroom.fromRow(rows[0]);
  }

  static async joinClassByCode(userId, rawCode) {
    if (!rawCode || !rawCode.trim()) {
      throw Object.assign(new Error('Please enter a Class Join Code.'), { status: 400 });
    }
    const code = rawCode.trim().toUpperCase();
    const { rows: classRows } = await pool.query('SELECT * FROM classrooms WHERE UPPER(join_code) = $1', [code]);
    if (classRows.length === 0) {
      throw Object.assign(new Error(`No classroom found with code "${code}".`), { status: 404 });
    }

    const classroom = Classroom.fromRow(classRows[0]);
    await pool.query(
      `INSERT INTO class_enrollments (classroom_id, user_id, classroom_points)
       VALUES ($1, $2, 0)
       ON CONFLICT (classroom_id, user_id) DO NOTHING`,
      [classroom.classroomId, userId]
    );

    return classroom;
  }

  static selectEffectiveScore(attempts, policy = 'best') {
    if (!attempts || attempts.length === 0) return null;
    const getScore = (item) =>
      item.instructor_override_score !== null && item.instructor_override_score !== undefined
        ? Number(item.instructor_override_score)
        : Number(item.score);

    if (policy === 'first') return getScore(attempts[0]);
    if (policy === 'latest') return getScore(attempts[attempts.length - 1]);
    return Math.max(...attempts.map(getScore));
  }

  static async getClassroomGradebook(classroomId) {
    const { rows: classRows } = await pool.query(
      `SELECT c.*, u.name AS instructor_name
       FROM classrooms c
       JOIN users u ON u.user_id = c.instructor_id
       WHERE c.classroom_id = $1`,
      [classroomId]
    );
    if (classRows.length === 0) {
      throw Object.assign(new Error('Classroom not found.'), { status: 404 });
    }
    const cls = classRows[0];

    const [studentsRes, gamesRes, quizzesRes, gameSubsRes, quizAttemptsRes] = await Promise.all([
      pool.query(
        `SELECT u.user_id, u.name, u.username, u.adventure_points, ce.classroom_points, ce.joined_at
         FROM class_enrollments ce
         JOIN users u ON u.user_id = ce.user_id
         WHERE ce.classroom_id = $1
         ORDER BY u.name ASC`,
        [classroomId]
      ),
      pool.query(
        `SELECT game_id, title, max_points, grading_policy, due_at
         FROM games
         WHERE classroom_id = $1 AND mode = 'classroom'
         ORDER BY game_id ASC`,
        [classroomId]
      ),
      pool.query(
        `SELECT quiz_id, title, max_points, grading_policy, due_at
         FROM quizzes
         WHERE classroom_id = $1 AND mode = 'classroom'
         ORDER BY quiz_id ASC`,
        [classroomId]
      ),
      pool.query(
        `SELECT submission_id, game_id, user_id, score, is_correct, instructor_override_score, instructor_note, submitted_at
         FROM game_submissions
         WHERE classroom_id = $1 AND mode = 'classroom'
         ORDER BY submitted_at ASC, submission_id ASC`,
        [classroomId]
      ),
      pool.query(
        `SELECT attempt_id, quiz_id, user_id, score, instructor_override_score, instructor_note, date_taken
         FROM quiz_attempts
         WHERE classroom_id = $1 AND mode = 'classroom'
         ORDER BY date_taken ASC, attempt_id ASC`,
        [classroomId]
      ),
    ]);

    const games = gamesRes.rows;
    const quizzes = quizzesRes.rows;
    const totalMissionPossible = games.reduce((sum, g) => sum + Number(g.max_points || 100), 0);
    const totalQuizPossible = quizzes.reduce((sum, q) => sum + Number(q.max_points || 100), 0);

    const rows = studentsRes.rows.map((student) => {
      let missionEarned = 0;
      let missionsCompleted = 0;
      let missionsAttempted = 0;

      for (const g of games) {
        const attempts = gameSubsRes.rows.filter(
          (s) => s.user_id === student.user_id && s.game_id === g.game_id
        );
        if (attempts.length > 0) {
          missionsAttempted++;
          const effectivePctOrPts = this.selectEffectiveScore(attempts, g.grading_policy);
          missionEarned += Math.min(Number(g.max_points), Math.max(0, effectivePctOrPts));
          if (attempts.some((a) => a.is_correct || (a.instructor_override_score !== null && a.instructor_override_score > 0))) {
            missionsCompleted++;
          }
        }
      }

      let quizEarned = 0;
      let quizzesCompleted = 0;
      let quizzesAttempted = 0;

      for (const q of quizzes) {
        const attempts = quizAttemptsRes.rows.filter(
          (a) => a.user_id === student.user_id && a.quiz_id === q.quiz_id
        );
        if (attempts.length > 0) {
          quizzesAttempted++;
          const effectivePct = this.selectEffectiveScore(attempts, q.grading_policy);
          const scaledPts = (Math.min(100, Math.max(0, effectivePct)) / 100) * Number(q.max_points || 100);
          quizEarned += scaledPts;
          quizzesCompleted++;
        }
      }

      const missionGradePct =
        totalMissionPossible > 0 ? Number(((missionEarned / totalMissionPossible) * 100).toFixed(1)) : 0;
      const quizGradePct =
        totalQuizPossible > 0 ? Number(((quizEarned / totalQuizPossible) * 100).toFixed(1)) : 0;

      let overallGradePct = 0;
      if (totalMissionPossible > 0 && totalQuizPossible > 0) {
        const mW = Number(cls.mission_weight);
        const qW = Number(cls.quiz_weight);
        overallGradePct = Number(((missionGradePct * mW + quizGradePct * qW) / (mW + qW)).toFixed(1));
      } else if (totalMissionPossible > 0) {
        overallGradePct = missionGradePct;
      } else if (totalQuizPossible > 0) {
        overallGradePct = quizGradePct;
      }

      return {
        studentId: student.user_id,
        name: student.name,
        username: student.username,
        classroomPoints: Number(student.classroom_points) || 0,
        missionsCompleted,
        missionsAttempted,
        totalMissions: games.length,
        missionPointsEarned: Math.round(missionEarned),
        missionPointsPossible: totalMissionPossible,
        missionGradePct,
        quizzesCompleted,
        quizzesAttempted,
        totalQuizzes: quizzes.length,
        quizPointsEarned: Math.round(quizEarned),
        quizPointsPossible: totalQuizPossible,
        quizGradePct,
        overallGradePct,
        extraPracticeAdventureXp: Number(student.adventure_points) || 0,
      };
    });

    return {
      classroom: {
        classroomId: cls.classroom_id,
        title: cls.title,
        section: cls.section,
        joinCode: cls.join_code,
        instructorName: cls.instructor_name,
        missionWeight: Number(cls.mission_weight),
        quizWeight: Number(cls.quiz_weight),
      },
      games,
      quizzes,
      students: rows,
    };
  }

  static async exportGradebookCsv(classroomId) {
    const { classroom, students } = await this.getClassroomGradebook(classroomId);
    const headers = [
      'Classroom',
      'Section',
      'Student Name',
      'Username',
      'Classroom XP',
      `Mission Grade (%) [Weight ${classroom.missionWeight}%]`,
      `Quiz Grade (%) [Weight ${classroom.quizWeight}%]`,
      'Overall Course Grade (%)',
      'Extra Practice Adventure XP (Non-Graded)',
    ];

    const escapeCsv = (val) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [headers.map(escapeCsv).join(',')];
    for (const s of students) {
      lines.push(
        [
          classroom.title,
          classroom.section,
          s.name,
          s.username,
          s.classroomPoints,
          s.missionGradePct,
          s.quizGradePct,
          s.overallGradePct,
          s.extraPracticeAdventureXp,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }

    return {
      filename: `${classroom.joinCode.toLowerCase()}-gradebook.csv`,
      csv: lines.join('\n'),
    };
  }

  static async getClassLeaderboard(classroomId) {
    const gradebook = await this.getClassroomGradebook(classroomId);
    const ranked = [...gradebook.students]
      .sort((a, b) => b.overallGradePct - a.overallGradePct || b.classroomPoints - a.classroomPoints)
      .map((s, idx) => {
        const levelInfo = ProgressService.deriveClassroomLevel(s.classroomPoints);
        return {
          rank: idx + 1,
          ...s,
          courseLevel: levelInfo.level,
          courseRankTitle: levelInfo.rankTitle,
        };
      });

    return {
      classroom: gradebook.classroom,
      leaderboard: ranked,
    };
  }

  static async getStudentClasses(userId) {
    const { rows } = await pool.query(
      `SELECT c.*, u.name AS instructor_name, ce.classroom_points, ce.joined_at,
              (SELECT COUNT(*)::int FROM games g WHERE g.classroom_id = c.classroom_id AND g.mode = 'classroom') AS game_count,
              (SELECT COUNT(*)::int FROM quizzes q WHERE q.classroom_id = c.classroom_id AND q.mode = 'classroom') AS quiz_count,
              (SELECT COUNT(*)::int FROM class_enrollments ce2 WHERE ce2.classroom_id = c.classroom_id) AS student_count
       FROM class_enrollments ce
       JOIN classrooms c ON c.classroom_id = ce.classroom_id
       JOIN users u ON u.user_id = c.instructor_id
       WHERE ce.user_id = $1
       ORDER BY ce.joined_at DESC`,
      [userId]
    );

    if (rows.length === 0) return [];

    const classIds = rows.map((r) => r.classroom_id);
    const [gamesRes, quizzesRes, gameSubsRes, quizAttemptsRes] = await Promise.all([
      pool.query(
        `SELECT game_id, classroom_id, max_points, grading_policy
         FROM games
         WHERE classroom_id = ANY($1::int[]) AND mode = 'classroom'
         ORDER BY game_id ASC`,
        [classIds]
      ),
      pool.query(
        `SELECT quiz_id, classroom_id, max_points, grading_policy
         FROM quizzes
         WHERE classroom_id = ANY($1::int[]) AND mode = 'classroom'
         ORDER BY quiz_id ASC`,
        [classIds]
      ),
      pool.query(
        `SELECT submission_id, game_id, classroom_id, score, is_correct, instructor_override_score
         FROM game_submissions
         WHERE classroom_id = ANY($1::int[]) AND user_id = $2 AND mode = 'classroom'
         ORDER BY submitted_at ASC, submission_id ASC`,
        [classIds, userId]
      ),
      pool.query(
        `SELECT attempt_id, quiz_id, classroom_id, score, instructor_override_score
         FROM quiz_attempts
         WHERE classroom_id = ANY($1::int[]) AND user_id = $2 AND mode = 'classroom'
         ORDER BY date_taken ASC, attempt_id ASC`,
        [classIds, userId]
      ),
    ]);

    return rows.map((row) => {
      const games = gamesRes.rows.filter((g) => g.classroom_id === row.classroom_id);
      const quizzes = quizzesRes.rows.filter((q) => q.classroom_id === row.classroom_id);
      const totalMissionPossible = games.reduce((sum, g) => sum + Number(g.max_points || 100), 0);
      const totalQuizPossible = quizzes.reduce((sum, q) => sum + Number(q.max_points || 100), 0);

      let missionEarned = 0;
      let missionsCompleted = 0;
      for (const g of games) {
        const attempts = gameSubsRes.rows.filter((s) => s.game_id === g.game_id);
        if (attempts.length > 0) {
          const effectivePts = this.selectEffectiveScore(attempts, g.grading_policy);
          missionEarned += Math.min(Number(g.max_points), Math.max(0, effectivePts));
          if (attempts.some((a) => a.is_correct || (a.instructor_override_score !== null && a.instructor_override_score > 0))) {
            missionsCompleted++;
          }
        }
      }

      let quizEarned = 0;
      let quizzesCompleted = 0;
      for (const q of quizzes) {
        const attempts = quizAttemptsRes.rows.filter((a) => a.quiz_id === q.quiz_id);
        if (attempts.length > 0) {
          const effectivePct = this.selectEffectiveScore(attempts, q.grading_policy);
          const scaledPts = (Math.min(100, Math.max(0, effectivePct)) / 100) * Number(q.max_points || 100);
          quizEarned += scaledPts;
          quizzesCompleted++;
        }
      }

      const missionGradePct =
        totalMissionPossible > 0 ? Number(((missionEarned / totalMissionPossible) * 100).toFixed(1)) : 0;
      const quizGradePct =
        totalQuizPossible > 0 ? Number(((quizEarned / totalQuizPossible) * 100).toFixed(1)) : 0;

      let overallGradePct = 0;
      if (totalMissionPossible > 0 && totalQuizPossible > 0) {
        const mW = Number(row.mission_weight);
        const qW = Number(row.quiz_weight);
        overallGradePct = Number(((missionGradePct * mW + quizGradePct * qW) / (mW + qW)).toFixed(1));
      } else if (totalMissionPossible > 0) {
        overallGradePct = missionGradePct;
      } else if (totalQuizPossible > 0) {
        overallGradePct = quizGradePct;
      }

      return {
        ...row,
        gradeSummary: {
          missionGradePct,
          quizGradePct,
          overallGradePct,
          missionsCompleted,
          totalMissions: games.length,
          quizzesCompleted,
          totalQuizzes: quizzes.length,
        },
      };
    });
  }

  static async getAllClassesForInstructor() {
    const { rows } = await pool.query(
      `SELECT c.*, u.name AS instructor_name,
              (SELECT COUNT(*)::int FROM class_enrollments ce WHERE ce.classroom_id = c.classroom_id) AS student_count,
              (SELECT COUNT(*)::int FROM games g WHERE g.classroom_id = c.classroom_id AND g.mode = 'classroom') AS game_count,
              (SELECT COUNT(*)::int FROM quizzes q WHERE q.classroom_id = c.classroom_id AND q.mode = 'classroom') AS quiz_count
       FROM classrooms c
       JOIN users u ON u.user_id = c.instructor_id
       ORDER BY c.classroom_id DESC`
    );
    return rows;
  }
}


const _origGetClassroomGradebook = ClassroomService.getClassroomGradebook.bind(ClassroomService);
ClassroomService.getClassroomGradebook = async function (classroomId) {
  const gb = await _origGetClassroomGradebook(classroomId);
  const list = gb.students || gb.rows || [];
  const hasMissions = (gb.games || []).length > 0;
  const hasQuizzes = (gb.quizzes || []).length > 0;
  const mWeight = Number(gb.classroom?.missionWeight ?? gb.classroom?.mission_weight ?? 50);
  const qWeight = Number(gb.classroom?.quizWeight ?? gb.classroom?.quiz_weight ?? 50);

  list.forEach((s) => {
    const hasAnyAttempt = Number(s.missionsAttempted || 0) > 0 || Number(s.quizzesAttempted || 0) > 0;
    let fixedOverall = null;

    if ((hasMissions || hasQuizzes) && hasAnyAttempt) {
      fixedOverall = Number(Number(s.overallGradePct ?? 0).toFixed(1));
    }

    if (s.overallGrade !== undefined) s.overallGrade = fixedOverall;
    if (s.overall_grade !== undefined) s.overall_grade = fixedOverall;
    s.overallGrade = fixedOverall;

    if (fixedOverall === null) s.standingLabel = 'No Grades Yet';
    else if (fixedOverall >= 90) s.standingLabel = 'Excellent';
    else if (fixedOverall >= 75) s.standingLabel = 'Passing';
    else s.standingLabel = 'Needs Attention';
  });

  list.sort((a, b) => {
    const ga = a.overallGrade === null ? -1 : a.overallGrade;
    const gbScore = b.overallGrade === null ? -1 : b.overallGrade;
    if (gbScore !== ga) return gbScore - ga;
    const pa = Number(a.classroomPoints ?? a.classroom_points ?? 0);
    const pb = Number(b.classroomPoints ?? b.classroom_points ?? 0);
    if (pb !== pa) return pb - pa;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });

  list.forEach((s, idx) => {
    s.rank = idx + 1;
  });

  return gb;
};

module.exports = ClassroomService;
