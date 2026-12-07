-- DSA Adventure v3 Relational Database Schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
  user_id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'INSTRUCTOR', 'STUDENT')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  adventure_points INTEGER NOT NULL DEFAULT 0,
  classroom_points INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS topics (
  topic_id SERIAL PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS data_structures (
  structure_id SERIAL PRIMARY KEY,
  topic_id INTEGER NOT NULL REFERENCES topics(topic_id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  complexity VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS algorithms (
  algorithm_id SERIAL PRIMARY KEY,
  topic_id INTEGER NOT NULL REFERENCES topics(topic_id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(30) NOT NULL CHECK (category IN ('SEARCHING', 'SORTING')),
  description TEXT NOT NULL,
  complexity VARCHAR(100) NOT NULL,
  requirements TEXT NOT NULL,
  use_case TEXT NOT NULL DEFAULT '',
  pseudocode TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS classrooms (
  classroom_id SERIAL PRIMARY KEY,
  instructor_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  section VARCHAR(80) NOT NULL DEFAULT 'General',
  join_code VARCHAR(16) UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  mission_weight INTEGER NOT NULL DEFAULT 50 CHECK (mission_weight BETWEEN 0 AND 100),
  quiz_weight INTEGER NOT NULL DEFAULT 50 CHECK (quiz_weight BETWEEN 0 AND 100)
);

CREATE TABLE IF NOT EXISTS class_enrollments (
  enrollment_id SERIAL PRIMARY KEY,
  classroom_id INTEGER NOT NULL REFERENCES classrooms(classroom_id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  classroom_points INTEGER NOT NULL DEFAULT 0,
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (classroom_id, user_id)
);

CREATE TABLE IF NOT EXISTS quizzes (
  quiz_id SERIAL PRIMARY KEY,
  topic_id INTEGER NOT NULL REFERENCES topics(topic_id) ON DELETE CASCADE,
  mode VARCHAR(20) NOT NULL DEFAULT 'adventure' CHECK (mode IN ('adventure', 'classroom')),
  classroom_id INTEGER NULL REFERENCES classrooms(classroom_id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  max_points INTEGER NOT NULL DEFAULT 100,
  grading_policy VARCHAR(20) NOT NULL DEFAULT 'best' CHECK (grading_policy IN ('best', 'latest', 'first')),
  due_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS questions (
  question_id SERIAL PRIMARY KEY,
  quiz_id INTEGER NOT NULL REFERENCES quizzes(quiz_id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  options_json TEXT,
  correct_answer TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  attempt_id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  quiz_id INTEGER NOT NULL REFERENCES quizzes(quiz_id) ON DELETE CASCADE,
  mode VARCHAR(20) NOT NULL DEFAULT 'adventure' CHECK (mode IN ('adventure', 'classroom')),
  classroom_id INTEGER NULL REFERENCES classrooms(classroom_id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  instructor_override_score INTEGER NULL,
  instructor_note TEXT NULL,
  date_taken TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS progress (
  progress_id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  topic_id INTEGER NOT NULL REFERENCES topics(topic_id) ON DELETE CASCADE,
  status VARCHAR(30) NOT NULL DEFAULT 'NOT_STARTED',
  points INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user_id, topic_id)
);

CREATE TABLE IF NOT EXISTS adventure_badges (
  badge_id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  badge_code VARCHAR(60) NOT NULL,
  badge_title VARCHAR(120) NOT NULL,
  badge_desc TEXT NOT NULL,
  awarded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, badge_code)
);

CREATE TABLE IF NOT EXISTS feedback (
  feedback_id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT
);

CREATE TABLE IF NOT EXISTS games (
  game_id SERIAL PRIMARY KEY,
  classroom_id INTEGER NULL REFERENCES classrooms(classroom_id) ON DELETE CASCADE,
  topic_id INTEGER NOT NULL REFERENCES topics(topic_id) ON DELETE CASCADE,
  mode VARCHAR(20) NOT NULL DEFAULT 'classroom' CHECK (mode IN ('adventure', 'classroom')),
  title VARCHAR(150) NOT NULL,
  game_type VARCHAR(40) NOT NULL CHECK (game_type IN ('PREDICT_NEXT_STEP', 'SORT_BUILDER', 'COMPLEXITY_ARENA')),
  algorithm_name VARCHAR(100) NOT NULL,
  dataset_json TEXT NOT NULL,
  target_value INTEGER,
  prompt_text TEXT NOT NULL,
  points_reward INTEGER NOT NULL DEFAULT 50,
  max_points INTEGER NOT NULL DEFAULT 100,
  grading_policy VARCHAR(20) NOT NULL DEFAULT 'best' CHECK (grading_policy IN ('best', 'latest', 'first')),
  due_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS game_submissions (
  submission_id SERIAL PRIMARY KEY,
  game_id INTEGER NOT NULL REFERENCES games(game_id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  mode VARCHAR(20) NOT NULL DEFAULT 'classroom' CHECK (mode IN ('adventure', 'classroom')),
  classroom_id INTEGER NULL REFERENCES classrooms(classroom_id) ON DELETE CASCADE,
  student_answer TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  instructor_override_score INTEGER NULL,
  instructor_note TEXT NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
