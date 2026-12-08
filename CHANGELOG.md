# Changelog

## 0.3.2 - 2026-12

### Added
- `POST /api/admin/games/:gameId/duplicate` to copy a classroom challenge (game type, algorithm, dataset, target value, prompt, points, and grading policy) into another section.
- `POST /api/admin/quizzes/:quizId/duplicate` to copy a classroom quiz and all of its questions into another section.
- `PATCH /api/admin/game-submissions/:submissionId` and `PATCH /api/admin/quiz-attempts/:attemptId` for instructor score overrides and feedback notes.
- Dedicated documentation files: `DATABASE.md`, `API.md`, `ARCHITECTURE.md`, and `CHANGELOG.md`.

### Fixed & Changed
- Enforced classroom ownership checks on game/quiz duplication, deletion, question creation, and submission overrides so instructors cannot modify another instructor's section (`403`).

## 0.3.0 - 2026-11

### Added
- Separated self-paced Adventure Mode from instructor-managed Classrooms.
- Added configurable mission/quiz category weights per classroom, weighted gradebook calculation, and CSV export (`GET /api/admin/classes/:classroomId/gradebook.csv`).
- Added step-by-step trace visualization and multi-algorithm performance benchmarks up to 100,000 items.
