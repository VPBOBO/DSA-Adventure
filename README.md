# DSA Adventure (v0.3.2)

A dual-mode Data Structures and Algorithms learning platform built with Node.js, Express, and PostgreSQL. Students practice independently in **Adventure Mode** or enroll in instructor-managed **Classrooms** with weighted gradebooks, configurable grading policies, and score overrides.

## Documentation

- **[API.md](./API.md)** — REST endpoints, authentication, role permissions, and request/response conventions.
- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Backend layers, PostgreSQL schema overview, security model, and frontend SPA structure.
- **[CHANGELOG.md](./CHANGELOG.md)** — Release history and recent classroom workflow additions.

## Core Features

- **Adventure Mode (Self-Paced Practice):** Topic summaries, interactive Array and Stack sandboxes, practice algorithm challenges, self-check quizzes, progress tracking, and a global Adventure leaderboard.
- **Algorithm Lab:** Step-by-step trace visualizer and multi-algorithm performance benchmarking (up to 100,000 elements) for Linear Search, Binary Search, Jump Search, Bubble Sort, Selection Sort, Merge Sort, and Quick Sort.
- **Instructor Classrooms & Multi-Section Cloning:** Create class sections with unique join codes, assign classroom-scoped challenges and quizzes, and losslessly duplicate games or quizzes (including all child questions) across sections.
- **Gradebook, Overrides & CSV Export:** Configure grading policies, customize classroom category weights, apply instructor score overrides with feedback notes on game submissions and quiz attempts, and export class gradebooks as CSV.
- **Role-Based Access Control:** Separate capabilities for `STUDENT`, `INSTRUCTOR`, and `ADMIN` accounts, with strict classroom ownership checks on section mutations and submission reviews.

## Tech Stack

- **Runtime & Framework:** Node.js, Express (`^4.19.2`)
- **Database:** PostgreSQL (`pg` `^8.12.0`)
- **Authentication:** JWT (`jsonwebtoken` `^9.0.2`), `bcryptjs` (`^2.4.3`)
- **Frontend:** Vanilla HTML, CSS, and JavaScript SPA served from `public/`

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Default `.env.example` values:
   ```env
   PORT=3000
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dsa_adventure
   JWT_SECRET=dsa_adventure_v2_secret_key
   ```

3. **Initialize the PostgreSQL database:**
   - **Full demo seed** (sample student, `DSA-2026` classroom, coursework, and default admin):
     ```bash
     npm run db:reset
     ```
   - **Clean curriculum seed** (topics, Adventure challenges, and default admin only):
     ```bash
     npm run db:clean
     ```
   - **Initialize schema only** (when the database is empty):
     ```bash
     npm run db:init
     ```

4. **Start the server:**
   ```bash
   npm start
   ```
   For development with automatic file-watch restarts:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

## Default Demo Accounts (`npm run db:reset`)

| Role | Username | Password | Notes |
|---|---|---|---|
| **Admin / Instructor** | `admin` | `admin123` | Full platform & classroom management |
| **Student** | `vpbobo` | `student123` | Enrolled in sample class code `DSA-2026` |

## Project Structure

```text
.
├── public/
│   ├── css/styles.css        # Application styling
│   ├── js/app.js             # Frontend SPA views and API client
│   └── index.html            # Main HTML shell
├── src/
│   ├── controllers/          # HTTP handlers (auth, admin, classrooms, quizzes, algorithms, content)
│   ├── db/
│   │   ├── initDb.js         # Schema runner and seed script
│   │   ├── pool.js           # PostgreSQL connection pool
│   │   └── schema.sql        # Relational database schema
│   ├── middleware/           # JWT authentication and role guards
│   ├── models/               # Data access queries
│   ├── routes/               # Express route definitions
│   ├── services/             # Grading logic, duplication, and algorithm runners
│   ├── app.js                # Express middleware and route mounting
│   └── server.js             # HTTP server entry point
├── API.md
├── ARCHITECTURE.md
├── CHANGELOG.md
├── README.md
├── .env.example
└── package.json
```
