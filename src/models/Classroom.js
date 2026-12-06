class Classroom {
  constructor(classroomId, instructorId, title, section, joinCode, description, missionWeight = 50, quizWeight = 50) {
    this.classroomId = classroomId;
    this.instructorId = instructorId;
    this.title = title;
    this.section = section;
    this.joinCode = joinCode;
    this.description = description;
    this.missionWeight = Number(missionWeight ?? 50);
    this.quizWeight = Number(quizWeight ?? 50);
  }

  static fromRow(row) {
    return new Classroom(
      row.classroom_id,
      row.instructor_id,
      row.title,
      row.section,
      row.join_code,
      row.description,
      row.mission_weight,
      row.quiz_weight
    );
  }
}

module.exports = Classroom;
