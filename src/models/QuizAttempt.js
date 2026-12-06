class QuizAttempt {
  constructor(
    attemptId,
    userId,
    quizId,
    score,
    dateTaken = new Date(),
    mode = 'adventure',
    classroomId = null,
    pointsAwarded = 0,
    instructorOverrideScore = null,
    instructorNote = null
  ) {
    this.attemptId = attemptId;
    this.userId = userId;
    this.quizId = quizId;
    this.score = score;
    this.dateTaken = dateTaken;
    this.mode = mode;
    this.classroomId = classroomId;
    this.pointsAwarded = Number(pointsAwarded) || 0;
    this.instructorOverrideScore = instructorOverrideScore;
    this.instructorNote = instructorNote;
  }

  static fromRow(row) {
    return new QuizAttempt(
      row.attempt_id,
      row.user_id,
      row.quiz_id,
      row.score,
      row.date_taken,
      row.mode,
      row.classroom_id,
      row.points_awarded,
      row.instructor_override_score,
      row.instructor_note
    );
  }
}

module.exports = QuizAttempt;
