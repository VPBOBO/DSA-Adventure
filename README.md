# DSA Adventure

A full-stack Data Structures and Algorithms learning platform built with Node.js, Express, and PostgreSQL. Students can explore topics, step through algorithm visualizers, run performance benchmarks, and join instructor-managed classrooms with graded challenges and quizzes.

## Features

- **Practice Mode:** Topic summaries, interactive Array and Stack sandboxes, practice challenges, self-check quizzes, and a leaderboard.
- **Algorithm Lab:** Step-by-step trace visualizer and multi-algorithm performance benchmarking (up to 100,000 elements) for Linear Search, Binary Search, Jump Search, Bubble Sort, Selection Sort, Merge Sort, and Quick Sort.
- **Classrooms & Gradebook:** Instructors can create class sections with join codes, assign graded algorithm challenges and quizzes with configurable grading policies (`best`, `latest`, `first`), override submission scores, adjust category weights, and export grades as CSV.

## Tech Stack

- **Backend:** Node.js, Express
- **Database:** PostgreSQL (`pg`)
- **Auth:** JWT (`jsonwebtoken`), `bcryptjs`
- **Frontend:** Vanilla HTML, CSS, and JavaScript (served from `public/`)

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example` and configure your PostgreSQL connection:
   ```bash
   cp .env.example .env
   ```
   Default variables in `.env.example`:
   ```env
   PORT=3000
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dsa_adventure
   JWT_SECRET=dsa_adventure_v2_secret_key
   ```

3. Initialize the database:
   - Seed with demo student, sample classroom (`DSA-2026`), and coursework:
     ```bash
     npm run db:reset
     ```
   - Or start clean with only the core curriculum, practice challenges, and default admin account:
     ```bash
     npm run db:clean
     ```
   - To initialize tables only when the database is empty:
     ```bash
     npm run db:init
     ```

4. Start the server:
   ```bash
   npm start
   ```
   For development with auto-reload:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

## Default Accounts (`npm run db:reset`)

- **Instructor / Admin:** `admin` / `admin123`
- **Student:** `vpbobo` / `student123`
- **Sample Class Code:** `DSA-2026`

## Project Structure

```text
.
├── public/
│   ├── css/styles.css        # App styling
│   ├── js/app.js             # Frontend SPA logic
│   └── index.html            # Main HTML shell
├── src/
│   ├── controllers/          # Route handlers (auth, admin, classrooms, quizzes, algorithms, content)
│   ├── db/
│   │   ├── initDb.js         # Schema runner and seed script
│   │   ├── pool.js           # PostgreSQL connection pool
│   │   └── schema.sql        # Database schema
│   ├── middleware/           # JWT auth and role checks
│   ├── models/               # Data access models
│   ├── routes/               # Express API routes
│   ├── services/             # Business logic, grading, and algorithm runners
│   ├── app.js                # Express app setup
│   └── server.js             # Entry point
├── .env.example
└── package.json
```
