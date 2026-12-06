class Algorithm {
  constructor(algorithmId, topicId, name, category, description, complexity, requirements) {
    this.algorithmId = algorithmId;
    this.topicId = topicId;
    this.name = name;
    this.category = category;
    this.description = description;
    this.complexity = complexity;
    this.requirements = requirements;
  }

  static fromRow(row) {
    return new Algorithm(
      row.algorithm_id,
      row.topic_id,
      row.name,
      row.category,
      row.description,
      row.complexity,
      row.requirements
    );
  }

  getInfo() {
    return {
      algorithmId: this.algorithmId,
      topicId: this.topicId,
      name: this.name,
      category: this.category,
      description: this.description,
    };
  }

  getComplexity() {
    return this.complexity;
  }

  getRequirements() {
    return this.requirements;
  }
}

module.exports = Algorithm;
