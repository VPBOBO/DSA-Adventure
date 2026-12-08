# API Reference

All endpoints accept and return JSON except the CSV gradebook download. Protected endpoints expect a JWT via `Authorization: Bearer <token>` or the auth cookie set on login.

## Auth (`/api/auth`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create a student account |
| `POST` | `/api/auth/login` | Public | Verify credentials and return a JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current user info and role |

## Curriculum, Progress & Adventure (`/api`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/topics` | Authenticated | List all DSA topics |
| `GET` | `/api/topics/:topicId` | Authenticated | Get topic overview, data structures, and algorithms |
| `GET` | `/api/algorithms` | Authenticated | List all algorithms with complexity and pseudocode |
| `GET` | `/api/progress` | Authenticated | Get the current user's topic progress |
| `PATCH` | `/api/progress` | Authenticated | Update status or points for a topic |
| `GET` | `/api/adventure/leaderboard` | Authenticated | Top Adventure Mode scores |
| `POST` | `/api/feedback` | Authenticated | Submit a 1-5 rating and optional comment |

## Algorithm Lab (`/api`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/datasets/generate` | Authenticated | Generate random, sorted, or reverse-sorted arrays |
| `POST` | `/api/algorithms/visualize` | Authenticated | Run an algorithm and return step-by-step state snapshots |
| `POST` | `/api/algorithms/performance` | Authenticated | Benchmark execution time and comparison/swap counts |

## Student Classrooms & Games (`/api`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/classes/me` | Authenticated | List sections the student has joined |
| `POST` | `/api/classes/join` | Authenticated | Join a section using its `joinCode` |
| `GET` | `/api/classes/:classroomId/leaderboard` | Authenticated | View rankings inside a joined section |
| `GET` | `/api/games/adventure` | Authenticated | List global Adventure challenges |
| `GET` | `/api/games/classroom` | Authenticated | List challenges assigned to the student's sections |
| `GET` | `/api/games/me` | Authenticated | Alias for `/api/games/classroom` |
| `POST` | `/api/games/:gameId/submit` | Authenticated | Submit a game answer and record the score |

## Quizzes (`/api`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/quizzes` | Authenticated | List Adventure and enrolled classroom quizzes |
| `GET` | `/api/quizzes/:quizId` | Authenticated | Get quiz details and questions |
| `POST` | `/api/quizzes/:quizId/submit` | Authenticated | Submit quiz answers and grade attempt |
| `GET` | `/api/quiz-attempts/me` | Authenticated | List the student's quiz attempts and instructor notes |

## Instructor & Admin (`/api/admin`)

All `/api/admin` routes require `INSTRUCTOR` or `ADMIN`. Instructors are restricted to classrooms, assignments, and submissions they own.

### Classrooms & Gradebooks

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/admin/classes` | Instructor / Admin | List classrooms owned by the instructor (or all for Admin) |
| `GET` | `/api/admin/classes/overview` | Instructor / Admin | Summary counts for sections, enrollments, and submissions |
| `POST` | `/api/admin/classes` | Instructor / Admin | Create a new section and join code |
| `PATCH` | `/api/admin/classes/:classroomId/weights` | Instructor / Admin | Set `mission_weight` and `quiz_weight` |
| `DELETE` | `/api/admin/classes/:classroomId` | Instructor / Admin | Delete an owned section |
| `GET` | `/api/admin/classes/:classroomId/gradebook` | Instructor / Admin | Calculate weighted student grades for a section |
| `GET` | `/api/admin/classes/:classroomId/gradebook.csv` | Instructor / Admin | Export section gradebook as CSV |
| `POST` | `/api/admin/classes/:classroomId/enroll` | Instructor / Admin | Add a student to a section |
| `DELETE` | `/api/admin/classes/:classroomId/enroll/:userId` | Instructor / Admin | Remove a student from a section |

### Games, Quizzes & Duplication

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/admin/games` | Instructor / Admin | List games accessible to the instructor |
| `POST` | `/api/admin/games` | Instructor / Admin | Create an Adventure or classroom game |
| `POST` | `/api/admin/games/:gameId/duplicate` | Instructor / Admin | Copy a game into target `classroomId` (`201`) |
| `DELETE` | `/api/admin/games/:gameId` | Instructor / Admin | Delete an owned game |
| `POST` | `/api/admin/quizzes` | Instructor / Admin | Create a quiz |
| `POST` | `/api/admin/quizzes/:quizId/duplicate` | Instructor / Admin | Copy a quiz and all its questions into target `classroomId` (`201`) |
| `DELETE` | `/api/admin/quizzes/:quizId` | Instructor / Admin | Delete an owned quiz |
| `POST` | `/api/admin/questions` | Instructor / Admin | Add a question to an owned quiz |

### Submission Review & Reports

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `PATCH` | `/api/admin/game-submissions/:submissionId` | Instructor / Admin | Update `instructor_override_score` and `instructor_note` |
| `PATCH` | `/api/admin/quiz-attempts/:attemptId` | Instructor / Admin | Update `instructor_override_score` and `instructor_note` |
| `GET` | `/api/admin/reports` | Instructor / Admin | View activity reports across managed sections |

### Admin-Only Operations

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/admin/users` | Instructor / Admin | List user accounts |
| `POST` | `/api/admin/users` | Admin only | Create a user with a chosen role |
| `PATCH` | `/api/admin/users/:userId` | Admin only | Edit user role, name, or active status |
| `POST` | `/api/admin/topics` | Admin only | Add a curriculum topic |
| `PUT` | `/api/admin/topics/:topicId` | Admin only | Edit a topic |
| `DELETE` | `/api/admin/topics/:topicId` | Admin only | Remove a topic |
| `DELETE` | `/api/admin/feedback/:feedbackId` | Admin only | Remove a feedback entry |
| `POST` | `/api/admin/maintenance/reset-activity` | Admin only | Wipe student attempts, submissions, and progress |
| `POST` | `/api/admin/maintenance/clean-slate` | Admin only | Reset the app back to clean curriculum data |
