# Changelog

All notable changes to **DSA Adventure** are documented in this file.

## [0.3.2] - 2026-12

### Added
- **Lossless Game Duplication (`POST /api/admin/games/:gameId/duplicate`):** Clone classroom challenges across sections while preserving `game_type`, `algorithm_name`, `dataset_json`, `target_value`, `prompt_text`, `max_points`, and `grading_policy`.
- **Quiz & Question Duplication (`POST /api/admin/quizzes/:quizId/duplicate`):** Duplicate classroom quizzes into another section and automatically copy all associated rows in `questions`.
- **Instructor Submission Overrides:** Added `PATCH /api/admin/game-submissions/:submissionId` and `PATCH /api/admin/quiz-attempts/:attemptId` so instructors can record `instructor_override_score` and `instructor_note` values reflected in the gradebook.
- **Project Documentation Suite:** Added `API.md`, `ARCHITECTURE.md`, and `CHANGELOG.md` alongside an updated `README.md`.

### Security
- **Cross-Instructor Ownership Enforcement:** Restricted game/quiz duplication, deletion, question creation, and submission/attempt score overrides to the owning classroom instructor (or `ADMIN`), returning `403 Forbidden` for unauthorized instructors.

## [0.3.0] - 2026-11

### Added
- Dual-mode architecture separating self-paced **Adventure Mode** from instructor-managed **Classrooms**.
- Configurable classroom category weights (`PATCH /api/admin/classes/:classroomId/weights`), weighted gradebook calculation, and CSV export (`GET /api/admin/classes/:classroomId/gradebook.csv`).
- Algorithm Lab step-by-step trace visualizer and multi-algorithm performance benchmarking up to 100,000 elements.
