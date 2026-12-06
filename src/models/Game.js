class Game {
  constructor(
    gameId,
    classroomId,
    topicId,
    title,
    gameType,
    algorithmName,
    dataset,
    targetValue,
    promptText,
    pointsReward,
    mode = 'classroom',
    maxPoints = 100,
    gradingPolicy = 'best',
    dueAt = null
  ) {
    this.gameId = gameId;
    this.classroomId = classroomId || null;
    this.topicId = topicId;
    this.title = title;
    this.gameType = gameType;
    this.algorithmName = algorithmName;
    this.dataset = dataset;
    this.targetValue = targetValue;
    this.promptText = promptText;
    this.pointsReward = Number(pointsReward) || 50;
    this.mode = mode || (this.classroomId ? 'classroom' : 'adventure');
    this.maxPoints = Number(maxPoints) || 100;
    this.gradingPolicy = gradingPolicy || 'best';
    this.dueAt = dueAt || null;
  }

  static fromRow(row) {
    let parsedDataset = [];
    try {
      parsedDataset = JSON.parse(row.dataset_json);
    } catch {
      parsedDataset = [];
    }
    return new Game(
      row.game_id,
      row.classroom_id,
      row.topic_id,
      row.title,
      row.game_type,
      row.algorithm_name,
      parsedDataset,
      row.target_value,
      row.prompt_text,
      row.points_reward,
      row.mode,
      row.max_points,
      row.grading_policy,
      row.due_at
    );
  }
}

module.exports = Game;
