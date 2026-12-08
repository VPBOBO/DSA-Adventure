# API Reference

All endpoints accept and return JSON unless noted otherwise (such as CSV gradebook exports). Protected routes require authentication via `Authorization: Bearer <token>` or an active auth cookie issued by `/api/auth/login`.

## Authentication (`/api/auth`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new user account |
| `POST` | `/api/auth/login` | Public | Authenticate credentials and issue JWT session |
| `GET` | `/api/auth/me` | Authenticated | Return the active user's profile and role |

## Topics, Progress & Adventure (`/api`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/topics` | Authenticated | List all DSA curriculum topics |
| `GET` | `/api/topics/:topicId` | Authenticated | Retrieve topic summary, algorithms, and materials |
| `GET` | `/api/algorithms` | Authenticated | List available algorithms and complexity metadata |
| `GET` | `/api/progress` | Authenticated | Get the current student's topic completion progress |
| `PATCH` | `/api/progress` | Authenticated | Update topic completion status |
| `GET` | `/api/adventure/leaderboard` | Authenticated | Fetch global Adventure Mode rankings |
| `POST` | `/api/feedback` | Authenticated | Submit platform or lesson feedback |

## Algorithm Lab (`/api`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/datasets/generate` | Authenticated | Generate random, sorted, or reverse-sorted test arrays |
| `POST` | `/api/algorithms/visualize` | Authenticated | Execute an algorithm and return step-by-step trace states |
| `POST` | `/api/algorithms/performance` | Authenticated | Benchmark execution time and operations across algorithms |

## Student Classrooms & Challenges (`/api`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/classes/me` | Authenticated | List classrooms the current student is enrolled in |
| `POST` | `/api/classes/join` | Authenticated | Enroll in a classroom section using its `joinCode` |
| `GET` | `/api/classes/:classroomId/leaderboard` | Authenticated | View classroom-specific student standings |
| `GET` | `/api/games/adventure` | Authenticated | List standalone Adventure Mode challenges |
| `GET` | `/api/games/classroom` | Authenticated | List challenges assigned to the student's classrooms |
| `GET` | `/api/games/me` | Authenticated | Alias for classroom-assigned challenges |
| `POST` | `/api/games/:gameId/submit` | Authenticated | Submit a challenge trace/solution for automated grading |

## Quizzes & Attempts (`/api`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/quizzes` | Authenticated | List Adventure and classroom quizzes visible to the user |
| `GET` | `/api/quizzes/:quizId` | Authenticated | Fetch quiz metadata and questions |
| `POST` | `/api/quizzes/:quizId/submit` | Authenticated | Submit quiz answers and compute score |
| `GET` | `/api/quiz-attempts/me` | Authenticated | Retrieve the student's past quiz attempts and overrides |

## Instructor & Admin Management (`/api/admin`)

Requires `INSTRUCTOR` or `ADMIN` role unless marked `ADMIN only`. Instructors may only modify classrooms, assignments, and submissions they own.

### Classrooms & Gradebooks

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/classes` | Instructor / Admin | List managed classroom sections |
| `GET` | `/api/admin/classes/overview` | Instructor / Admin | Fetch aggregate classroom enrollment and completion metrics |
| `POST` | `/api/admin/classes` | Instructor / Admin | Create a new classroom section and join code |
| `PATCH` | `/api/admin/classes/:classroomId/weights` | Instructor / Admin | Update category grading weights for a classroom |
| `DELETE` | `/api/admin/classes/:classroomId` | Instructor / Admin | Delete an owned classroom section |
| `GET` | `/api/admin/classes/:classroomId/gradebook` | Instructor / Admin | Compute weighted student grades for a section |
| `GET` | `/api/admin/classes/:classroomId/gradebook.csv` | Instructor / Admin | Download section gradebook as a CSV file |
| `POST` | `/api/admin/classes/:classroomId/enroll` | Instructor / Admin | Manually enroll a student in a classroom |
| `DELETE` | `/api/admin/classes/:classroomId/enroll/:userId` | Instructor / Admin | Remove a student from a classroom |

### Games, Quizzes & Multi-Section Cloning

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/games` | Instructor / Admin | List challenges visible to the instructor |
| `POST` | `/api/admin/games` | Instructor / Admin | Create a new Adventure or classroom challenge |
| `POST` | `/api/admin/games/:gameId/duplicate` | Instructor / Admin | Losslessly clone a game into target `classroomId` (`201`) |
| `DELETE` | `/api/admin/games/:gameId` | Instructor / Admin | Delete an owned challenge |
| `POST` | `/api/admin/quizzes` | Instructor / Admin | Create a new quiz |
| `POST` | `/api/admin/quizzes/:quizId/duplicate` | Instructor / Admin | Clone a quiz and all its questions into target `classroomId` (`201`) |
| `DELETE` | `/api/admin/quizzes/:quizId` | Instructor / Admin | Delete an owned quiz |
| `POST` | `/api/admin/questions` | Instructor / Admin | Add a multiple-choice question to an owned quiz |

### Submission Review & Overrides

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `PATCH` | `/api/admin/game-submissions/:submissionId` | Instructor / Admin | Set `instructor_override_score` and `instructor_note` on a submission |
| `PATCH` | `/api/admin/quiz-attempts/:attemptId` | Instructor / Admin | Set `instructor_override_score` and `instructor_note` on a quiz attempt |
| `GET` | `/api/admin/reports` | Instructor / Admin | Retrieve platform and classroom activity reports |

### Platform Administration (`ADMIN` Only)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/users` | Instructor / Admin | List user accounts |
| `POST` | `/api/admin/users` | Admin only | Create a user with an explicit role |
| `PATCH` | `/api/admin/users/:userId` | Admin only | Update user details or role |
| `POST` | `/api/admin/topics` | Admin only | Create a new curriculum topic |
| `PUT` | `/api/admin/topics/:topicId` | Admin only | Update an existing topic |
| `DELETE` | `/api/admin/topics/:topicId` | Admin only | Delete a topic |
| `POST` | `/api/admin/maintenance/reset-activity` | Admin only | Clear student submissions and quiz attempts |
| `POST` | `/api/admin/maintenance/clean-slate` | Admin only | Reset database to clean curriculum state |
