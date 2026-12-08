# Architecture

## Request Flow

DSA Adventure is a monolith Express app serving both the REST API and the static frontend from `public/`:

```text
public/ (index.html, js/app.js, css/styles.css)
   │  fetch() + JWT
   ▼
src/app.js
   ├── src/routes/*.js            Route definitions
   ├── src/middleware/            requireAuth & requireRole guards
   ├── src/controllers/*.js       Request validation and HTTP responses
   ├── src/services/*.js          Algorithm execution, grading rules, cloning
   └── src/models/*.js + pool.js  PostgreSQL queries (see DATABASE.md)
```

## Dual-Mode Separation

Challenges (`games`) and quizzes (`quizzes`) share the same tables and grading code but operate in two modes:

1. **Adventure Mode (`mode = 'adventure'`):** Open to all logged-in students. Points go toward `users.adventure_points`, topic `progress`, `adventure_badges`, and the global Adventure leaderboard.
2. **Classroom Mode (`mode = 'classroom'`):** Scoped to a single `classroom_id`. Only enrolled students see those assignments, and points count toward `class_enrollments.classroom_points` and that section's gradebook.

## Grading Policies & Overrides

Each classroom game and quiz defines `max_points` and a `grading_policy`:

- **`best`:** Counts the student's highest attempt score.
- **`latest`:** Counts the most recent submission.
- **`first`:** Locks in the first submission score.

When an instructor reviews a submission or quiz attempt and sets `instructor_override_score`, the gradebook uses that override in place of the automated `score` and displays `instructor_note` to the student. Final section grades combine challenge and quiz percentages using `classrooms.mission_weight` and `classrooms.quiz_weight`.

## Access Control

- **JWT Auth (`requireAuth`):** Verifies the signed token and populates `req.user` (`userId`, `username`, `role`).
- **Role Check (`requireRole`):** Gates `/api/admin` to `INSTRUCTOR` and `ADMIN`, and restricts user management, topic editing, and database maintenance endpoints to `ADMIN`.
- **Section Ownership:** Before duplicating or deleting a game/quiz, adding questions, or overriding a student score, the backend checks that `classrooms.instructor_id` matches `req.user.userId` (bypassed only for `ADMIN`). Cross-instructor requests return `403`.
