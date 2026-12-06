class Topic {
  constructor(topicId, title, description) {
    this.topicId = topicId;
    this.title = title;
    this.description = description;
  }

  static fromRow(row) {
    return new Topic(row.topic_id, row.title, row.description);
  }

  viewTopic() {
    return { topicId: this.topicId, title: this.title, description: this.description };
  }
}

module.exports = Topic;
