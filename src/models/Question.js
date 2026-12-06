class Question {
  constructor(questionId, quizId, questionText, correctAnswer, options = null) {
    this.questionId = questionId;
    this.quizId = quizId;
    this.questionText = questionText;
    this.correctAnswer = correctAnswer;
    this.options = options;
  }

  static fromRow(row) {
    let parsedOptions = null;
    if (row.options_json) {
      try {
        parsedOptions = JSON.parse(row.options_json);
      } catch {
        parsedOptions = null;
      }
    }
    return new Question(row.question_id, row.quiz_id, row.question_text, row.correct_answer, parsedOptions);
  }

  checkAnswer(answer) {
    if (answer === null || answer === undefined) return false;
    const normalizedUser = String(answer).trim().toLowerCase().replace(/\s+/g, ' ');
    const normalizedCorrect = String(this.correctAnswer).trim().toLowerCase().replace(/\s+/g, ' ');
    return normalizedUser === normalizedCorrect;
  }
}

module.exports = Question;
