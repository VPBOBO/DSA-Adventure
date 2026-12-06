class Quiz {
  constructor(
    quizId,
    topicId,
    title,
    mode = 'adventure',
    classroomId = null,
    maxPoints = 100,
    gradingPolicy = 'best',
    dueAt = null
  ) {
    this.quizId = quizId;
    this.topicId = topicId;
    this.title = title;
    this.mode = mode || 'adventure';
    this.classroomId = classroomId || null;
    this.maxPoints = Number(maxPoints) || 100;
    this.gradingPolicy = gradingPolicy || 'best';
    this.dueAt = dueAt || null;
  }

  static fromRow(row) {
    return new Quiz(
      row.quiz_id,
      row.topic_id,
      row.title,
      row.mode,
      row.classroom_id,
      row.max_points,
      row.grading_policy,
      row.due_at
    );
  }

  startQuiz() {
    return `Starting quiz: ${this.title}`;
  }

  calculateScore(correct, total) {
    if (total <= 0) return 0;
    return Math.round((correct / total) * 100);
  }
}

module.exports = Quiz;
