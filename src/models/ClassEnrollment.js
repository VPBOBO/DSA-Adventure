class ClassEnrollment {
  constructor(enrollmentId, classroomId, userId, classroomPoints = 0, joinedAt = new Date()) {
    this.enrollmentId = enrollmentId;
    this.classroomId = classroomId;
    this.userId = userId;
    this.classroomPoints = Number(classroomPoints) || 0;
    this.joinedAt = joinedAt;
  }

  static fromRow(row) {
    return new ClassEnrollment(
      row.enrollment_id,
      row.classroom_id,
      row.user_id,
      row.classroom_points,
      row.joined_at
    );
  }
}

module.exports = ClassEnrollment;
