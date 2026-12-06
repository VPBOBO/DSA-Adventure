const pool = require('../db/pool');
const Quiz = require('../models/Quiz');
const Question = require('../models/Question');
const QuizAttempt = require('../models/QuizAttempt');
const ProgressService = require('./ProgressService');

class QuizService {
  static async loadQuizWithQuestions(quizId, includeAnswers = false) {
    const { rows: quizRows } = await pool.query('SELECT * FROM quizzes WHERE quiz_id = $1', [quizId]);
    if (quizRows.length === 0) {
      throw Object.assign(new Error('Quiz not found.'), { status: 404 });
    }
    const quiz = Quiz.fromRow(quizRows[0]);
    const { rows: qRows } = await pool.query(
      'SELECT * FROM questions WHERE quiz_id = $1 ORDER BY question_id ASC',
      [quizId]
    );
    const questions = qRows.map(Question.fromRow).map((q) => ({
      questionId: q.questionId,
      quizId: q.quizId,
      questionText: q.questionText,
      options: q.options,
      ...(includeAnswers ? { correctAnswer: q.correctAnswer } : {}),
    }));

    return { quiz, questions };
  }

  static async gradeAndSaveAttempt(userId, quizId, submittedAnswers) {
    const { rows: quizRows } = await pool.query('SELECT * FROM quizzes WHERE quiz_id = $1', [quizId]);
    if (quizRows.length === 0) {
      throw Object.assign(new Error('Quiz not found.'), { status: 404 });
    }
    const quiz = Quiz.fromRow(quizRows[0]);

    const { rows: qRows } = await pool.query(
      'SELECT * FROM questions WHERE quiz_id = $1 ORDER BY question_id ASC',
      [quizId]
    );
    if (qRows.length === 0) {
      throw Object.assign(new Error('This quiz has no questions yet.'), { status: 400 });
    }

    const questionEntities = qRows.map(Question.fromRow);
    let correctCount = 0;
    const breakdown = questionEntities.map((q) => {
      const userAns = submittedAnswers ? submittedAnswers[q.questionId] : '';
      const isCorrect = q.checkAnswer(userAns);
      if (isCorrect) correctCount++;
      return {
        questionId: q.questionId,
        questionText: q.questionText,
        userAnswer: userAns || '',
        correctAnswer: q.correctAnswer,
        isCorrect,
      };
    });

    const score = quiz.calculateScore(correctCount, questionEntities.length);

    // Award XP based on personal improvement (prevents infinite XP farming on repeats)
    const { rows: prevBestRes } = await pool.query(
      'SELECT COALESCE(MAX(score), 0)::int AS best_score FROM quiz_attempts WHERE user_id = $1 AND quiz_id = $2',
      [userId, quizId]
    );
    const prevBestScore = prevBestRes[0]?.best_score || 0;
    const potentialXp = correctCount * 25;
    const prevEarnedXp = Math.round((prevBestScore / 100) * (questionEntities.length * 25));
    const pointsAwarded = Math.max(0, potentialXp - prevEarnedXp);

    const { rows: attemptRows } = await pool.query(
      `INSERT INTO quiz_attempts (user_id, quiz_id, mode, classroom_id, score, points_awarded)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, quizId, quiz.mode, quiz.classroomId, score, pointsAwarded]
    );

    const attempt = QuizAttempt.fromRow(attemptRows[0]);

    if (quiz.mode === 'adventure') {
      const status = score >= 70 ? 'COMPLETED' : 'IN_PROGRESS';
      await ProgressService.awardAdventurePoints(userId, pointsAwarded, quiz.topicId, status);
      if (score === 100) {
        await ProgressService.awardBadge(
          userId,
          'QUIZ_PERFECTION',
          'Flawless Theorist',
          'Scored 100% on an Adventure Self-Check Quiz.'
        );
      }
    } else {
      // Classroom Mode: awards Classroom XP & records graded attempt in class gradebook
      await ProgressService.awardClassroomPoints(userId, quiz.classroomId, pointsAwarded);
    }

    const progressSummary = await ProgressService.getStudentSummary(userId);

    return {
      quiz,
      attempt,
      mode: quiz.mode,
      correctCount,
      totalQuestions: questionEntities.length,
      score,
      pointsEarned: pointsAwarded,
      breakdown,
      progressSummary,
    };
  }
}

module.exports = QuizService;
