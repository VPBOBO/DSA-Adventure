const pool = require('../db/pool');
const Game = require('../models/Game');
const GameSubmission = require('../models/GameSubmission');
const AlgorithmService = require('./AlgorithmService');
const DatasetService = require('./DatasetService');
const ProgressService = require('./ProgressService');

class GameService {
  static async createGame({
    classroomId,
    topicId,
    mode = 'classroom',
    title,
    gameType,
    algorithmName,
    datasetRaw,
    targetValue,
    promptText,
    pointsReward,
    maxPoints = 100,
    gradingPolicy = 'best',
    dueAt = null,
  }) {
    const cleanMode = mode === 'adventure' ? 'adventure' : 'classroom';
    if (!topicId || !title || !gameType || !algorithmName || !promptText) {
      throw Object.assign(new Error('Topic, title, game type, algorithm, and prompt are required.'), { status: 400 });
    }
    if (cleanMode === 'classroom' && !classroomId) {
      throw Object.assign(new Error('Target classroom is required for Classroom Mode missions.'), { status: 400 });
    }

    let datasetArr;
    if (gameType === 'COMPLEXITY_ARENA') {
      const size = Number(datasetRaw) || 50000;
      datasetArr = [size];
    } else {
      datasetArr = DatasetService.parseManualData(datasetRaw || '10, 20, 30, 40, 50, 60, 70');
    }

    const validPolicies = ['best', 'latest', 'first'];
    const cleanPolicy = validPolicies.includes(gradingPolicy) ? gradingPolicy : 'best';

    const { rows } = await pool.query(
      `INSERT INTO games (
         classroom_id, topic_id, mode, title, game_type, algorithm_name,
         dataset_json, target_value, prompt_text, points_reward, max_points, grading_policy, due_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        cleanMode === 'classroom' ? Number(classroomId) : null,
        Number(topicId),
        cleanMode,
        title.trim(),
        gameType,
        algorithmName,
        JSON.stringify(datasetArr),
        targetValue !== '' && targetValue !== null && targetValue !== undefined ? Number(targetValue) : null,
        promptText.trim(),
        Number(pointsReward) || 50,
        Number(maxPoints) || 100,
        cleanPolicy,
        dueAt && String(dueAt).trim() ? new Date(dueAt) : null,
      ]
    );
    return Game.fromRow(rows[0]);
  }

  static async getAdventureGamesForStudent(userId) {
    const { rows } = await pool.query(
      `SELECT g.*, t.title AS topic_title,
              EXISTS (
                SELECT 1 FROM game_submissions gs
                WHERE gs.game_id = g.game_id AND gs.user_id = $1 AND gs.is_correct = TRUE
              ) AS completed,
              COALESCE((
                SELECT MAX(gs.score) FROM game_submissions gs
                WHERE gs.game_id = g.game_id AND gs.user_id = $1
              ), 0)::int AS best_score
       FROM games g
       JOIN topics t ON t.topic_id = g.topic_id
       WHERE g.mode = 'adventure'
       ORDER BY g.game_id ASC`,
      [userId]
    );

    return rows.map((r) => {
      const game = Game.fromRow(r);
      return this.buildPlayableChallenge(game, 'Adventure Arena', 'ADVENTURE', r.topic_title, r.completed, r.best_score, null);
    });
  }

  static async getClassroomGamesForStudent(userId) {
    const { rows } = await pool.query(
      `SELECT g.*, c.title AS classroom_title, c.join_code, t.title AS topic_title,
              EXISTS (
                SELECT 1 FROM game_submissions gs
                WHERE gs.game_id = g.game_id AND gs.user_id = $1 AND gs.is_correct = TRUE
              ) AS completed,
              COALESCE((
                SELECT MAX(COALESCE(gs.instructor_override_score, gs.score))
                FROM game_submissions gs
                WHERE gs.game_id = g.game_id AND gs.user_id = $1
              ), 0)::int AS best_score,
              (
                SELECT gs.instructor_note
                FROM game_submissions gs
                WHERE gs.game_id = g.game_id AND gs.user_id = $1 AND gs.instructor_note IS NOT NULL AND gs.instructor_note <> ''
                ORDER BY gs.submitted_at DESC LIMIT 1
              ) AS latest_instructor_note
       FROM games g
       JOIN classrooms c ON c.classroom_id = g.classroom_id
       JOIN class_enrollments ce ON ce.classroom_id = c.classroom_id AND ce.user_id = $1
       JOIN topics t ON t.topic_id = g.topic_id
       WHERE g.mode = 'classroom'
       ORDER BY g.game_id ASC`,
      [userId]
    );

    return rows.map((r) => {
      const game = Game.fromRow(r);
      return this.buildPlayableChallenge(
        game,
        r.classroom_title,
        r.join_code,
        r.topic_title,
        r.completed,
        r.best_score,
        r.latest_instructor_note
      );
    });
  }

  static buildPlayableChallenge(
    game,
    classroomTitle,
    joinCode,
    topicTitle,
    completed = false,
    bestScore = 0,
    instructorNote = null
  ) {
    const base = {
      gameId: game.gameId,
      mode: game.mode,
      classroomId: game.classroomId,
      classroomTitle,
      joinCode,
      topicId: game.topicId,
      topicTitle,
      title: game.title,
      gameType: game.gameType,
      algorithmName: game.algorithmName,
      dataset: game.dataset,
      targetValue: game.targetValue,
      promptText: game.promptText,
      pointsReward: game.pointsReward,
      maxPoints: game.maxPoints,
      gradingPolicy: game.gradingPolicy,
      dueAt: game.dueAt,
      completed,
      bestScore,
      instructorNote,
    };

    if (game.gameType === 'PREDICT_NEXT_STEP') {
      const viz = AlgorithmService.runVisualization(game.algorithmName, game.dataset, game.targetValue);
      const previewStep = viz.steps[0] || { array: game.dataset, activeIndices: [], message: '' };
      const nextStep = viz.steps[1] || viz.steps[0];

      const candidateIndices =
        nextStep && nextStep.activeIndices && nextStep.activeIndices.length > 0 ? nextStep.activeIndices : [0];
      const correctVal = String(nextStep.array[candidateIndices[0]]);

      const distractors = Array.from(new Set(game.dataset.map(String))).filter((v) => v !== correctVal);
      const choices = [correctVal, ...distractors.slice(0, 3)].sort(() => Math.random() - 0.5);

      base.previewStep = previewStep;
      base.choices = choices;
    } else if (game.gameType === 'COMPLEXITY_ARENA') {
      base.timeLimitMs = Number(game.targetValue) || 50;
      base.datasetSize = game.dataset[0] || 50000;
      base.choices = ['Bubble Sort', 'Selection Sort', 'Merge Sort', 'Quick Sort'];
    }

    return base;
  }

  static async evaluateSubmission(userId, gameId, studentAnswer) {
    const { rows } = await pool.query('SELECT * FROM games WHERE game_id = $1', [gameId]);
    if (rows.length === 0) {
      throw Object.assign(new Error('Game challenge not found.'), { status: 404 });
    }
    const game = Game.fromRow(rows[0]);

    let isCorrect = false;
    let feedbackMessage = '';
    let recordedAnswer = String(studentAnswer ?? '').trim();

    if (game.gameType === 'PREDICT_NEXT_STEP') {
      const viz = AlgorithmService.runVisualization(game.algorithmName, game.dataset, game.targetValue);
      const nextStep = viz.steps[1] || viz.steps[0];
      const idx = nextStep.activeIndices && nextStep.activeIndices.length > 0 ? nextStep.activeIndices[0] : 0;
      const expectedVal = String(nextStep.array[idx]);

      isCorrect = recordedAnswer === expectedVal;
      feedbackMessage = isCorrect
        ? `Spot on! Next step inspects ${expectedVal} (${nextStep.message}).`
        : `Not quite — the next inspected value was ${expectedVal} (${nextStep.message}).`;
    } else if (game.gameType === 'SORT_BUILDER') {
      let arr;
      try {
        arr = Array.isArray(studentAnswer) ? studentAnswer.map(Number) : JSON.parse(studentAnswer);
      } catch {
        throw Object.assign(new Error('Invalid array submission.'), { status: 400 });
      }
      const expectedSorted = [...game.dataset].sort((a, b) => a - b);
      isCorrect =
        Array.isArray(arr) &&
        arr.length === expectedSorted.length &&
        arr.every((val, i) => val === expectedSorted[i]);

      recordedAnswer = JSON.stringify(arr);
      feedbackMessage = isCorrect
        ? `Array sorted cleanly into [${expectedSorted.join(', ')}]!`
        : `Array [${arr.join(', ')}] is not yet sorted in ascending order.`;
    } else if (game.gameType === 'COMPLEXITY_ARENA') {
      const chosenAlgo = recordedAnswer;
      const size = game.dataset[0] || 50000;
      const timeLimitMs = Number(game.targetValue) || 50;

      if ((chosenAlgo === 'Bubble Sort' || chosenAlgo === 'Selection Sort') && size > 25000) {
        isCorrect = false;
        feedbackMessage = `${chosenAlgo} is O(n^2) and timed out on ${size.toLocaleString()} elements (limit: ${timeLimitMs} ms). Try an O(n log n) algorithm!`;
      } else {
        const testData = DatasetService.generateRandomData(size, 1, 100000);
        const perf = AlgorithmService.runPerformanceTest(chosenAlgo, testData);
        isCorrect = perf.executionTimeMs <= timeLimitMs;
        feedbackMessage = isCorrect
          ? `${chosenAlgo} sorted ${size.toLocaleString()} items in ${perf.executionTimeMs} ms (within the ${timeLimitMs} ms target)!`
          : `${chosenAlgo} took ${perf.executionTimeMs} ms, exceeding the ${timeLimitMs} ms limit.`;
      }
    }

    const { rows: prevWins } = await pool.query(
      'SELECT COUNT(*)::int AS wins FROM game_submissions WHERE game_id = $1 AND user_id = $2 AND is_correct = TRUE',
      [gameId, userId]
    );
    const alreadyWon = prevWins[0].wins > 0;
    const pointsAwarded = isCorrect && !alreadyWon ? game.pointsReward : 0;
    const academicScore = isCorrect ? game.maxPoints : 0;

    const { rows: subRows } = await pool.query(
      `INSERT INTO game_submissions (
         game_id, user_id, mode, classroom_id, student_answer, is_correct, score, points_awarded
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [gameId, userId, game.mode, game.classroomId, recordedAnswer, isCorrect, academicScore, pointsAwarded]
    );

    if (game.mode === 'adventure') {
      if (pointsAwarded > 0) {
        await ProgressService.awardAdventurePoints(userId, pointsAwarded, game.topicId, 'IN_PROGRESS');
      }
      if (isCorrect) {
        await ProgressService.awardBadge(
          userId,
          'ARENA_VICTOR',
          'Arena Victor',
          'Cleared an Adventure Arena algorithmic trial.'
        );
        if (game.gameType === 'COMPLEXITY_ARENA') {
          await ProgressService.awardBadge(
            userId,
            'SPEED_DEMON',
            'Complexity Speedster',
            'Beat the clock in the O(n log n) Complexity Speed Arena.'
          );
        }
      }
    } else {
      // Classroom Mode: awards Classroom XP & course grade only — never inflates Adventure XP
      if (pointsAwarded > 0) {
        await ProgressService.awardClassroomPoints(userId, game.classroomId, pointsAwarded);
      }
    }

    const progressSummary = await ProgressService.getStudentSummary(userId);
    return {
      submission: GameSubmission.fromRow(subRows[0]),
      mode: game.mode,
      isCorrect,
      score: academicScore,
      maxPoints: game.maxPoints,
      pointsAwarded,
      alreadyWon,
      feedbackMessage,
      progressSummary,
    };
  }
}

module.exports = GameService;
