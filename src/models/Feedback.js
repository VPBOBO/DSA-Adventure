class Feedback {
  constructor(feedbackId, userId, rating, comment) {
    this.feedbackId = feedbackId;
    this.userId = userId;
    this.rating = rating;
    this.comment = comment;
  }

  static fromRow(row) {
    return new Feedback(row.feedback_id, row.user_id, row.rating, row.comment);
  }

  submitFeedback() {
    return {
      feedbackId: this.feedbackId,
      userId: this.userId,
      rating: this.rating,
      comment: this.comment,
    };
  }
}

module.exports = Feedback;
