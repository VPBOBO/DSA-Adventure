const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const User = require('../models/User');
const Classroom = require('../models/Classroom');

const SECRET = process.env.JWT_SECRET || process.env.APP_SECRET || 'dsa-adventure-v3-secret';

class AuthService {
  static async hashPassword(plainPassword) {
    return bcrypt.hash(plainPassword, 10);
  }

  static createToken(user) {
    const payload = JSON.stringify({
      userId: user.userId,
      username: user.username,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    const encoded = Buffer.from(payload).toString('base64url');
    const sig = crypto.createHmac('sha256', SECRET).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  static verifyToken(token) {
    if (!token || !token.includes('.')) return null;
    const [encoded, sig] = token.split('.');
    const expectedSig = crypto.createHmac('sha256', SECRET).update(encoded).digest('base64url');
    if (sig !== expectedSig) return null;
    try {
      const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
      if (data.exp && Date.now() > data.exp) return null;
      return data;
    } catch {
      return null;
    }
  }

  static async authenticate(username, password) {
    if (!username || !password) {
      throw Object.assign(new Error('Username and password are required.'), { status: 400 });
    }
    const cleanUsername = username.trim().toLowerCase();
    const { rows } = await pool.query('SELECT * FROM users WHERE LOWER(username) = $1', [cleanUsername]);
    if (rows.length === 0) {
      throw Object.assign(new Error('Invalid username or password.'), { status: 401 });
    }

    const user = User.fromRow(rows[0]);
    if (!user.isAccountActive()) {
      throw Object.assign(new Error('Account is inactive. Contact an Admin/Instructor.'), { status: 403 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw Object.assign(new Error('Invalid username or password.'), { status: 401 });
    }

    const token = this.createToken(user);
    return { user, token };
  }

  static async registerAccount({ name, username, password, role = 'STUDENT', joinCode = '' }) {
    if (!name || !name.trim() || !username || !username.trim() || !password) {
      throw Object.assign(new Error('Full name, username, and password are required.'), { status: 400 });
    }
    if (password.length < 4) {
      throw Object.assign(new Error('Password must be at least 4 characters.'), { status: 400 });
    }

    const cleanRole = String(role || 'STUDENT').trim().toUpperCase() === 'ADMIN' ? 'ADMIN' : 'STUDENT';
    const cleanUsername = username.trim().toLowerCase();
    const cleanJoinCode = cleanRole === 'STUDENT' && joinCode ? joinCode.trim().toUpperCase() : '';
    const passwordHash = await this.hashPassword(password);
    const safeRole = ['ADMIN', 'INSTRUCTOR', ['ADMIN', 'INSTRUCTOR', 'STUDENT'].includes(role) ? role : 'STUDENT'].includes(role) ? role : 'STUDENT';

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      let joinedClass = null;
      if (cleanJoinCode) {
        const { rows: classRows } = await client.query(
          'SELECT * FROM classrooms WHERE UPPER(join_code) = $1',
          [cleanJoinCode]
        );
        if (classRows.length === 0) {
          throw Object.assign(
            new Error(`No classroom found with code "${cleanJoinCode}". Check the code or leave it blank.`),
            { status: 404 }
          );
        }
        joinedClass = Classroom.fromRow(classRows[0]);
      }

      const { rows } = await client.query(
        `INSERT INTO users (name, username, password_hash, role, is_active, adventure_points, classroom_points)
         VALUES ($1, $2, $3, $4, TRUE, 0, 0)
         RETURNING *`,
        [name.trim(), cleanUsername, passwordHash, cleanRole]
      );
      const user = User.fromRow(rows[0]);

      if (joinedClass) {
        await client.query(
          `INSERT INTO class_enrollments (classroom_id, user_id, classroom_points)
           VALUES ($1, $2, 0)
           ON CONFLICT (classroom_id, user_id) DO NOTHING`,
          [joinedClass.classroomId, user.userId]
        );
      }

      await client.query('COMMIT');
      const token = this.createToken(user);
      return { user, token, joinedClass };
    } catch (err) {
      await client.query('ROLLBACK');
      if (err.code === '23505') {
        throw Object.assign(new Error('That username is already taken.'), { status: 409 });
      }
      throw err;
    } finally {
      client.release();
    }
  }

  static async registerStudent(name, username, password, joinCode = '') {
    return this.registerAccount({ name, username, password, role: 'STUDENT', joinCode });
  }

  static authorize(user, allowedRoles) {
    if (!user || !user.isAccountActive()) return false;
    return allowedRoles.includes(user.getRole());
  }
}

module.exports = AuthService;
