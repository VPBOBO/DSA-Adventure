class Algorithm {
  constructor(
    algorithmId,
    topicId,
    name,
    category,
    description,
    complexity,
    requirements,
    useCase = '',
    pseudocode = ''
  ) {
    this.algorithmId = algorithmId;
    this.topicId = topicId;
    this.name = name;
    this.category = category;
    this.description = description;
    this.complexity = complexity;
    this.requirements = requirements;
    this.useCase = useCase;
    this.pseudocode = pseudocode;
  }

  static fromRow(row) {
    return new Algorithm(
      row.algorithm_id,
      row.topic_id,
      row.name,
      row.category,
      row.description,
      row.complexity,
      row.requirements,
      row.use_case || '',
      row.pseudocode || ''
    );
  }

  getInfo() {
    return {
      algorithmId: this.algorithmId,
      topicId: this.topicId,
      name: this.name,
      category: this.category,
      description: this.description,
      useCase: this.useCase,
    };
  }

  getComplexity() {
    return this.complexity;
  }

  getRequirements() {
    return this.requirements;
  }

  getUseCase() {
    return this.useCase;
  }

  getPseudocode() {
    return this.pseudocode;
  }
}

module.exports = Algorithm;
