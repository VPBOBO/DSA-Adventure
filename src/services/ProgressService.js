const pool = require('../db/pool');
const Progress = require('../models/Progress');

class ProgressService {
  static deriveAdventureLevel(adventurePoints) {
    const pts = Math.max(0, Number(adventurePoints) || 0);
    const level = Math.floor(pts / 100) + 1;
    const ranks = [
      'Novice Scout',
      'Pathfinder',
      'Algorithm Ranger',
      'Complexity Sage',
      'Grand Architect',
    ];
    const rankTitle = ranks[Math.min(level - 1, ranks.length - 1)];
    return {
      points: pts,
      level,
      rankTitle,
      nextLevelPoints: level * 100,
    };
  }

  static deriveClassroomLevel(classroomPoints) {
    const pts = Math.max(0, Number(classroomPoints) || 0);
    const level = Math.floor(pts / 100) + 1;
    const ranks = [
      'Cadet',
      'Apprentice',
      'Lab Fellow',
      'Senior Analyst',
      'Honor Scholar',
    ];
    const rankTitle = ranks[Math.min(level - 1, ranks.length - 1)];
    return {
      points: pts,
      level,
      rankTitle,
      nextLevelPoints: level * 100,
    };
  }

  static async awardBadge(userId, badgeCode, badgeTitle, badgeDesc) {
    const { rows } = await pool.query(
      `INSERT INTO adventure_badges (user_id, badge_code, badge_title, badge_desc)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, badge_code) DO NOTHING
       RETURNING *`,
      [userId, badgeCode, badgeTitle, badgeDesc]
    );
    return rows[0] || null;
  }

  static async awardAdventurePoints(userId, pointsToAdd, topicId = null, newStatus = null) {
    const pts = Math.max(0, Number(pointsToAdd) || 0);

    if (pts > 0) {
      const { rows: uRows } = await pool.query(
        `UPDATE users
         SET adventure_points = adventure_points + $1
         WHERE user_id = $2
         RETURNING adventure_points`,
        [pts, userId]
      );
      const newAdvPts = uRows[0]?.adventure_points || 0;
      if (newAdvPts >= 100) {
        await this.awardBadge(
          userId,
          'ADVENTURE_100',
          '100 XP Milestone',
          'Earned 100+ Practice XP across topics, lab traces, and challenges.'
        );
      }
      if (newAdvPts >= 250) {
        await this.awardBadge(
          userId,
          'ADVENTURE_250',
          '250 XP Milestone',
          'Reached 250+ Practice XP in self-guided study and challenges.'
        );
      }
    }

    if (topicId) {
      const { rows: existing } = await pool.query(
        'SELECT * FROM progress WHERE user_id = $1 AND topic_id = $2',
        [userId, topicId]
      );

      if (existing.length === 0) {
        const status = newStatus || 'IN_PROGRESS';
        await pool.query(
          `INSERT INTO progress (user_id, topic_id, status, points)
           VALUES ($1, $2, $3, $4)`,
          [userId, topicId, status, pts]
        );
      } else {
        const progress = Progress.fromRow(existing[0]);
        progress.addPoints(pts);
        if (newStatus && progress.status !== 'COMPLETED') progress.updateProgress(newStatus);
        await pool.query(
          `UPDATE progress SET status = $1, points = $2 WHERE progress_id = $3`,
          [progress.status, progress.points, progress.progressId]
        );
      }
    }
  }

  static async awardClassroomPoints(userId, classroomId, pointsToAdd) {
    const pts = Math.max(0, Number(pointsToAdd) || 0);
    if (pts <= 0) return;

    await pool.query(
      `UPDATE users
       SET classroom_points = classroom_points + $1
       WHERE user_id = $2`,
      [pts, userId]
    );

    if (classroomId) {
      await pool.query(
        `UPDATE class_enrollments
         SET classroom_points = classroom_points + $1
         WHERE classroom_id = $2 AND user_id = $3`,
        [pts, classroomId, userId]
      );
    }
  }

  static async getStudentSummary(userId) {
    const [userRes, progressRes, badgesRes] = await Promise.all([
      pool.query('SELECT adventure_points, classroom_points FROM users WHERE user_id = $1', [userId]),
      pool.query(
        `SELECT p.progress_id, p.user_id, p.topic_id, p.status, p.points, t.title AS topic_title
         FROM topics t
         LEFT JOIN progress p ON p.topic_id = t.topic_id AND p.user_id = $1
         ORDER BY t.topic_id ASC`,
        [userId]
      ),
      pool.query(
        `SELECT badge_id, badge_code, badge_title, badge_desc, awarded_at
         FROM adventure_badges
         WHERE user_id = $1
         ORDER BY awarded_at DESC`,
        [userId]
      ),
    ]);

    const userRow = userRes.rows[0] || { adventure_points: 0, classroom_points: 0 };
    const adventure = this.deriveAdventureLevel(userRow.adventure_points);
    const classroom = this.deriveClassroomLevel(userRow.classroom_points);

    const topicProgress = progressRes.rows.map((r) => ({
      progressId: r.progress_id || null,
      userId,
      topicId: r.topic_id,
      topicTitle: r.topic_title,
      status: r.status || 'NOT_STARTED',
      points: r.points || 0,
    }));

    return {
      userId,
      adventure,
      classroom,
      badges: badgesRes.rows,
      topicProgress,
      // Backward-compatible summary fields
      totalPoints: adventure.points,
      level: adventure.level,
    };
  }

  static async updateTopicProgress(userId, topicId, status) {
    const allowedStatuses = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];
    if (!allowedStatuses.includes(status)) {
      throw Object.assign(new Error('Invalid progress status.'), { status: 400 });
    }

    const { rows } = await pool.query(
      `INSERT INTO progress (user_id, topic_id, status, points)
       VALUES ($1, $2, $3, 0)
       ON CONFLICT (user_id, topic_id)
       DO UPDATE SET status = CASE
         WHEN progress.status = 'COMPLETED' THEN 'COMPLETED'
         ELSE EXCLUDED.status
       END
       RETURNING *`,
      [userId, topicId, status]
    );

    if (status === 'COMPLETED') {
      await this.awardBadge(
        userId,
        'QUEST_SCHOLAR',
        'Topic Scholar',
        'Completed a DSA topic in Practice Mode.'
      );
    }

    return Progress.fromRow(rows[0]);
  }

  static async getAdventureLeaderboard(limit = 20) {
    const { rows } = await pool.query(
      `SELECT u.user_id, u.name, u.username, u.adventure_points,
              (SELECT COUNT(*)::int FROM adventure_badges ab WHERE ab.user_id = u.user_id) AS badge_count,
              (SELECT COUNT(*)::int FROM progress p WHERE p.user_id = u.user_id AND p.status = 'COMPLETED') AS quests_completed
       FROM users u
       WHERE u.role = 'STUDENT' AND u.is_active = TRUE
       ORDER BY u.adventure_points DESC, badge_count DESC, u.name ASC
       LIMIT $1`,
      [limit]
    );

    return rows.map((r, idx) => {
      const rankInfo = this.deriveAdventureLevel(r.adventure_points);
      return {
        rank: idx + 1,
        userId: r.user_id,
        name: r.name,
        username: r.username,
        adventurePoints: r.adventure_points,
        level: rankInfo.level,
        rankTitle: rankInfo.rankTitle,
        badgeCount: r.badge_count,
        questsCompleted: r.quests_completed,
      };
    });
  }
}

module.exports = ProgressService;
