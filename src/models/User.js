class User {
  constructor(userId, name, username, passwordHash, role, isActive, adventurePoints = 0, classroomPoints = 0) {
    this.userId = userId;
    this.name = name;
    this.username = username;
    this.passwordHash = passwordHash;
    this.role = role;
    this.isActive = isActive;
    this.adventurePoints = Number(adventurePoints) || 0;
    this.classroomPoints = Number(classroomPoints) || 0;
  }

  static fromRow(row) {
    return new User(
      row.user_id,
      row.name,
      row.username,
      row.password_hash,
      row.role,
      row.is_active,
      row.adventure_points,
      row.classroom_points
    );
  }

  isAccountActive() {
    return this.isActive === true;
  }

  getRole() {
    return this.role;
  }

  toSafeJSON() {
    return {
      userId: this.userId,
      name: this.name,
      username: this.username,
      role: this.role,
      isActive: this.isActive,
      adventurePoints: this.adventurePoints,
      classroomPoints: this.classroomPoints,
    };
  }
}

module.exports = User;
