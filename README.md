# DSA Adventure

A full-stack Data Structures and Algorithms learning platform built with Node.js, Express, and PostgreSQL. Students can practice on their own in Adventure Mode or join instructor-run classrooms with graded labs, quizzes, and weighted gradebooks.

## Docs

- [DATABASE.md](./DATABASE.md) - PostgreSQL schema, table relationships, connection settings, and seed scripts
- [API.md](./API.md) - REST endpoints, auth rules, and role permissions
- [ARCHITECTURE.md](./ARCHITECTURE.md) - Request flow, dual-mode design, grading policies, and ownership checks
- [CHANGELOG.md](./CHANGELOG.md) - Release notes

## What It Does

- **Adventure Mode:** Self-paced topic notes, interactive Array and Stack sandboxes, practice algorithm challenges, quizzes, topic progress tracking, and a global leaderboard.
- **Algorithm Lab:** Step-by-step execution traces and side-by-side runtime benchmarks (up to 100,000 items) for Linear Search, Binary Search, Jump Search, Bubble Sort, Selection Sort, Merge Sort, and Quick Sort.
- **Classrooms & Section Cloning:** Instructors create class sections with join codes, assign section-specific labs and quizzes, and clone existing activities (including quiz questions) into other sections.
- **Gradebook & Overrides:** Supports `best`, `latest`, and `first` grading policies, custom mission/quiz weights per section, manual score overrides with instructor notes, and CSV gradebook exports.
- **Roles:** Separate access for `STUDENT`, `INSTRUCTOR`, and `ADMIN` accounts. Instructors can only edit, duplicate, grade, or delete content in sections they own.

## Tech Stack

- **Backend:** Node.js, Express
- **Database:** PostgreSQL (`pg`)
- **Auth:** JWT (`jsonwebtoken`), `bcryptjs`
- **Frontend:** Vanilla HTML, CSS, and JavaScript in `public/`

## Quick Start

### Option 1: Docker Compose (Windows, macOS, Linux)

Requires Docker Desktop (Windows/macOS) or Docker Engine with Compose (Linux). No local Node.js or PostgreSQL installation needed.

1. Build and start the app and PostgreSQL containers:
   ```bash
   docker compose up --build
   ```
   On first boot, the container creates the database tables and seeds the demo accounts and sample classroom automatically.

2. Open `http://localhost:3000`.

Useful container commands:
- Run in the background: `docker compose up -d --build`
- Switch to clean curriculum-only seed: `docker compose exec app npm run db:clean`
- Reset demo data back to defaults: `docker compose exec app npm run db:reset`
- Stop containers (keeps database volume): `docker compose down`
- Stop containers and wipe database volume: `docker compose down -v`

### Option 2: Local Node.js & PostgreSQL

Requires Node.js 18+ and a running PostgreSQL server.

1. Install packages:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and set your PostgreSQL credentials:
   ```bash
   cp .env.example .env
   ```
   On Windows Command Prompt, use `copy .env.example .env`.

3. Create and seed the PostgreSQL tables (see [DATABASE.md](./DATABASE.md) for details):
   - Full demo setup (sample student, `DSA-2026` section, labs, quiz, and admin):
     ```bash
     npm run db:reset
     ```
   - Clean curriculum setup (topics, algorithms, Adventure practice items, and admin only):
     ```bash
     npm run db:clean
     ```
   - Initialize tables only when the database is empty:
     ```bash
     npm run db:init
     ```

4. Run the server:
   ```bash
   npm start
   ```
   Or with file watching during development:
   ```bash
   npm run dev
   ```
   Visit `http://localhost:3000`.

## Demo Logins

Available automatically on first `docker compose up` or after running `npm run db:reset`:

| Role | Username | Password | Details |
| --- | --- | --- | --- |
| Admin / Instructor | `admin` | `admin123` | Full admin and classroom access |
| Student | `vpbobo` | `student123` | Enrolled in `CS 201` (join code `DSA-2026`) |

## Folder Layout

```text
.
├── public/
│   ├── css/styles.css      # Layout and component styles
│   ├── js/app.js           # Client-side views and API calls
│   └── index.html          # Single-page shell
├── src/
│   ├── controllers/        # Route handlers (auth, admin, classrooms, quizzes, algorithms, content)
│   ├── db/
│   │   ├── initDb.js       # Table creation and seed runner
│   │   ├── pool.js         # PostgreSQL pool config
│   │   └── schema.sql      # SQL table definitions
│   ├── middleware/         # JWT verification and role guards
│   ├── models/             # SQL query helpers
│   ├── routes/             # Express routers
│   ├── services/           # Grading rules, cloning, and algorithm execution
│   ├── app.js              # Express setup and static serving
│   └── server.js           # HTTP server startup
├── API.md
├── ARCHITECTURE.md
├── CHANGELOG.md
├── DATABASE.md
├── Dockerfile
├── docker-compose.yml
├── README.md
├── .dockerignore
├── .env.example
└── package.json
```
