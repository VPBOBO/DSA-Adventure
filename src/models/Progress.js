class Progress {
  constructor(progressId, userId, topicId, status, points = 0) {
    this.progressId = progressId;
    this.userId = userId;
    this.topicId = topicId;
    this.status = status;
    this.points = points;
  }

  static fromRow(row) {
    return new Progress(row.progress_id, row.user_id, row.topic_id, row.status, row.points);
  }

  updateProgress(status) {
    this.status = status;
  }

  addPoints(points) {
    this.points += Number(points) || 0;
  }
}

module.exports = Progress;
