# Database Guide

DSA Adventure uses PostgreSQL with 14 relational tables defined in `src/db/schema.sql`.

## Connection Config (`src/db/pool.js`)

`pool.js` checks environment variables in this order:

1. **Discrete host settings** (used whenever `DB_HOST` is set):
   - `DB_HOST` (default: `localhost`)
   - `DB_PORT` (default: `5432`)
   - `DB_NAME` (default: `dsa_adventure`)
   - `DB_USER` (default: `postgres`)
   - `DB_PASSWORD` (default: `postgres`)
2. **Connection string:** `DATABASE_URL` (for example, `postgresql://postgres:postgres@localhost:5432/dsa_adventure`)
3. **Local fallback:** `postgres@localhost:5432/dsa_adventure`

## Initialization & Seed Scripts (`src/db/initDb.js`)

| Command | Script | What It Runs |
| --- | --- | --- |
| `npm run db:init` | `node src/db/initDb.js` | Executes `schema.sql` (`CREATE TABLE IF NOT EXISTS`). Skips seeding if `users` already has rows. |
| `npm run db:reset` | `node src/db/initDb.js --reset` | Drops all 14 tables with `CASCADE`, rebuilds the schema, and seeds the `admin` user, curriculum data, demo student `vpbobo`, and sample section `DSA-2026`. |
| `npm run db:clean` | `node src/db/initDb.js --reset --clean` | Drops and rebuilds all tables, then seeds only `admin`, the 3 topics, 3 data structures, 7 algorithms, 2 Adventure quizzes, and 3 Adventure games. |

## Schema Reference (`src/db/schema.sql`)

### Users & Classrooms

- **`users`**
  - `user_id` (PK), `name`, `username` (UNIQUE), `password_hash`, `role` (`ADMIN`, `INSTRUCTOR`, `STUDENT`), `is_active`, `adventure_points`, `classroom_points`
- **`classrooms`**
  - `classroom_id` (PK), `instructor_id` (FK -> `users`), `title`, `section` (default `'General'`), `join_code` (UNIQUE), `description`, `mission_weight` (0-100, default `50`), `quiz_weight` (0-100, default `50`)
- **`class_enrollments`**
  - `enrollment_id` (PK), `classroom_id` (FK -> `classrooms`), `user_id` (FK -> `users`), `classroom_points`, `joined_at`, `UNIQUE (classroom_id, user_id)`

### Curriculum Content

- **`topics`**
  - `topic_id` (PK), `title`, `description`
- **`data_structures`**
  - `structure_id` (PK), `topic_id` (FK -> `topics`), `name`, `description`, `complexity`
- **`algorithms`**
  - `algorithm_id` (PK), `topic_id` (FK -> `topics`), `name`, `category` (`SEARCHING` or `SORTING`), `description`, `complexity`, `requirements`, `use_case`, `pseudocode`

### Challenges & Submissions

- **`games`**
  - `game_id` (PK), `classroom_id` (nullable FK -> `classrooms`), `topic_id` (FK -> `topics`), `mode` (`adventure` or `classroom`), `title`, `game_type` (`PREDICT_NEXT_STEP`, `SORT_BUILDER`, `COMPLEXITY_ARENA`), `algorithm_name`, `dataset_json`, `target_value` (INTEGER), `prompt_text`, `points_reward` (default `50`), `max_points` (default `100`), `grading_policy` (`best`, `latest`, `first`), `due_at`
- **`game_submissions`**
  - `submission_id` (PK), `game_id` (FK -> `games`), `user_id` (FK -> `users`), `mode` (`adventure` or `classroom`), `classroom_id` (nullable FK -> `classrooms`), `student_answer`, `is_correct`, `score`, `points_awarded`, `instructor_override_score` (nullable), `instructor_note` (nullable), `submitted_at`

### Quizzes & Attempts

- **`quizzes`**
  - `quiz_id` (PK), `topic_id` (FK -> `topics`), `mode` (`adventure` or `classroom`), `classroom_id` (nullable FK -> `classrooms`), `title`, `max_points` (default `100`), `grading_policy` (`best`, `latest`, `first`), `due_at`
- **`questions`**
  - `question_id` (PK), `quiz_id` (FK -> `quizzes`), `question_text`, `options_json`, `correct_answer`
- **`quiz_attempts`**
  - `attempt_id` (PK), `user_id` (FK -> `users`), `quiz_id` (FK -> `quizzes`), `mode` (`adventure` or `classroom`), `classroom_id` (nullable FK -> `classrooms`), `score`, `points_awarded`, `instructor_override_score` (nullable), `instructor_note` (nullable), `date_taken`

### Progress, Badges & Feedback

- **`progress`**
  - `progress_id` (PK), `user_id` (FK -> `users`), `topic_id` (FK -> `topics`), `status` (default `'NOT_STARTED'`), `points`, `UNIQUE (user_id, topic_id)`
- **`adventure_badges`**
  - `badge_id` (PK), `user_id` (FK -> `users`), `badge_code`, `badge_title`, `badge_desc`, `awarded_at`, `UNIQUE (user_id, badge_code)`
- **`feedback`**
  - `feedback_id` (PK), `user_id` (FK -> `users`), `rating` (1-5), `comment`

## Schema Conventions

- **Cascading deletes:** All foreign keys use `ON DELETE CASCADE`. Deleting a classroom removes its enrollments, section games, section quizzes, and related student submissions.
- **Dual-mode scoping:** Adventure items set `mode = 'adventure'` and `classroom_id = NULL`. Classroom items set `mode = 'classroom'` and reference a specific `classroom_id`.
- **Manual overrides:** Automated grading writes to `score`. When an instructor overrides a grade, `instructor_override_score` and `instructor_note` are populated without overwriting the original automated `score`.
