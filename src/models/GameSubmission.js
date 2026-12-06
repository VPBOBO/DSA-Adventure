class GameSubmission {
  constructor(
    submissionId,
    gameId,
    userId,
    studentAnswer,
    isCorrect,
    pointsAwarded,
    submittedAt = new Date(),
    mode = 'classroom',
    classroomId = null,
    score = 0,
    instructorOverrideScore = null,
    instructorNote = null
  ) {
    this.submissionId = submissionId;
    this.gameId = gameId;
    this.userId = userId;
    this.studentAnswer = studentAnswer;
    this.isCorrect = isCorrect;
    this.pointsAwarded = Number(pointsAwarded) || 0;
    this.submittedAt = submittedAt;
    this.mode = mode;
    this.classroomId = classroomId;
    this.score = Number(score) || 0;
    this.instructorOverrideScore = instructorOverrideScore;
    this.instructorNote = instructorNote;
  }

  static fromRow(row) {
    return new GameSubmission(
      row.submission_id,
      row.game_id,
      row.user_id,
      row.student_answer,
      row.is_correct,
      row.points_awarded,
      row.submitted_at,
      row.mode,
      row.classroom_id,
      row.score,
      row.instructor_override_score,
      row.instructor_note
    );
  }
}

module.exports = GameSubmission;
