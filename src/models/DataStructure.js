class DataStructure {
  constructor(structureId, topicId, name, description, complexity) {
    this.structureId = structureId;
    this.topicId = topicId;
    this.name = name;
    this.description = description;
    this.complexity = complexity;
  }

  static fromRow(row) {
    return new DataStructure(row.structure_id, row.topic_id, row.name, row.description, row.complexity);
  }

  displayInfo() {
    return `${this.name}: ${this.description}`;
  }

  getComplexity() {
    return this.complexity;
  }
}

module.exports = DataStructure;
