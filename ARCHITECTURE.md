# Architecture Overview

## System Layers

DSA Adventure follows a layered Express architecture backed by PostgreSQL and a single-page vanilla JavaScript client:

```text
Browser SPA (public/index.html, public/js/app.js, public/css/styles.css)
        │  JSON / CSV over HTTP + JWT
        ▼
Express App (src/app.js)
        │
        ├── Routes (src/routes/*.js)
        ├── Auth & Role Middleware (src/middleware/authMiddleware.js)
        ├── Controllers (src/controllers/*.js)
        ├── Services (src/services/*.js)  ──► Algorithm Execution, Grading, Duplication
        └── Models & Pool (src/models/*.js, src/db/pool.js)
                │
                ▼
        PostgreSQL (src/db/schema.sql)
```

## Dual-Mode Content Model

Content in `games` and `quizzes` supports two operating modes via the `mode` column:

1. **Adventure Mode (`mode = 'adventure'`):** Global self-paced challenges and quizzes available to all authenticated students. Scores feed the global Adventure leaderboard and topic progress tracker.
2. **Classroom Mode (`mode = 'classroom'`):** Section-scoped challenges and quizzes tied to a specific `classroom_id`. Instructors assign work per section, clone existing activities across sections via `/duplicate` endpoints, and compute weighted section grades.

## Security & Ownership Enforcement

- **Authentication:** `requireAuth` validates JWT tokens signed with `JWT_SECRET` and attaches `req.user` (`userId`, `username`, `role`).
- **Role Guards:** `requireRole('INSTRUCTOR', 'ADMIN')` gates all `/api/admin/*` routes; destructive platform operations and user/topic administration require `ADMIN`.
- **Classroom Ownership Isolation:** Before duplicating or deleting games/quizzes, adding quiz questions, or overriding student scores, controllers verify that the target resource's classroom belongs to `req.user.userId` (unless `req.user.role === 'ADMIN'`), returning `403 Forbidden` on cross-instructor access attempts.

## Core Relational Entities

| Table | Purpose |
|---|---|
| `users` | Student, instructor, and admin credentials (`bcryptjs` password hashes) and roles |
| `topics` | DSA curriculum modules and reference content |
| `classrooms` | Instructor-owned sections with unique `join_code` values and category weights |
| `classroom_enrollments` | Many-to-many mapping between students and classrooms |
| `games` | Algorithm challenges (`game_type`, `algorithm_name`, `dataset_json`, `target_value`, `grading_policy`, `max_points`) |
| `quizzes` & `questions` | Quiz headers and JSON-encoded multiple-choice options with canonical answers |
| `game_submissions` | Student challenge runs, automated scores, and optional `instructor_override_score` / `instructor_note` |
| `quiz_attempts` | Student quiz submissions, automated scores, and optional `instructor_override_score` / `instructor_note` |
