# Task & Time Manager

A full-stack employee task and time tracking application built with React, Vite, Node.js, Express, and MySQL. It enables employees to register and sign in securely, manage tasks, track work sessions with database-backed timers, log manual entries, and monitor daily productive time and break time on a clean dashboard.

**Repository:** [https://github.com/RakshaRd/task-time-manager](https://github.com/RakshaRd/task-time-manager)

---

## Key Features

- **Employee Profile Registration:** First-time users can create an employee profile with Full Name, Designation, Employee ID, Email, Phone Number, and a password (minimum 8 characters, hashed with `bcryptjs`), then transition directly to the dashboard.
- **Secure Login & Logout:** Session-based authentication using `express-session` backed by MySQL (`express-mysql-session`), `bcryptjs` password verification, `POST /api/users/login` rate limiting (`express-rate-limit`), and session/cookie cleanup on logout.
- **Task Creation & Editing:** Create tasks with a name, optional comment, and expected completion time in minutes. Edit task names and comments without altering recorded timer durations or logs.
- **Database-Backed Task Timer (Start, Pause, Resume, Stop):**
  - Enforces a single `in_progress` task per employee using MySQL transactions and `FOR UPDATE` row locking.
  - Records individual work intervals in `task_time_logs` using MySQL timestamps (`NOW()`).
  - Supports multiple Pause and Resume cycles while accumulating `total_seconds` in `tasks` and surviving browser refreshes.
  - Marks tasks as `completed` with a `completed_at` timestamp when stopped.
- **Manual Task Entry:** Log completed work retrospectively with task name, start time, end time, and optional comments; duration is calculated and saved in both `tasks` and `task_time_logs` inside a transaction.
- **Productive Time & Break Time Tracking:** Calculates today's productive time (including active sessions and midnight-crossing sessions) and break gaps between consecutive sessions using the `Asia/Kolkata` business timezone.
- **Dashboard Analytics & Task Table:** Displays summary cards (Total Productive Time, Break Time, Completed Tasks, Expected vs Actual), visual time-distribution and task-status bars, live search, status badges (`Pending`, `In Progress`, `Paused`, `Completed`), and status-based action buttons.

---

## Technologies Used

### Frontend
- **React** (`^19.3.1`)
- **Vite** (`^8.4.5`)
- **Axios** (`^1.23.0`)
- **React Router DOM** (`^7.18.8`)
- **CSS** (component and layout stylesheets)

### Backend & Database
- **Node.js** & **Express.js** (`^5.3.0`)
- **MySQL 8** with **mysql2** (`^3.27.0`)
- **express-session** (`^1.19.0`) & **express-mysql-session** (`^3.0.3`)
- **bcryptjs** for password hashing
- **helmet**, **cors**, **express-rate-limit**, and **dotenv**

---

## Project Folder Structure

```text
task-time-manager/
├── backend/
│   ├── config/
│   │   └── db.js                              # MySQL connection pool
│   ├── controllers/
│   │   ├── taskController.js                  # Task CRUD, timer actions, manual entry, summary
│   │   └── userController.js                  # Registration, login, logout, current session
│   ├── routes/
│   │   ├── taskRoutes.js                      # /api/tasks routes
│   │   └── userRoutes.js                      # /api/users routes (with login rate limiter)
│   ├── scripts/
│   │   ├── migrate_add_password_hash.js       # Adds users.password_hash column safely
│   │   ├── migrate_schema_improvements.js     # Adds unique email & composite indexes safely
│   │   └── setUserPassword.js                 # Local admin CLI to set/reset user passwords
│   ├── .env.example                           # Backend environment template
│   ├── package.json
│   └── server.js                              # Express app, Helmet, CORS, session & routes
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── CreateTask.jsx                 # New task form
│   │   │   ├── EditTask.jsx / EditTask.css    # Edit task name & comment form
│   │   │   └── ManualTaskEntry.jsx / .css     # Manual start/end time entry form
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx                  # Sidebar, summary cards, charts, task table
│   │   │   ├── Login.jsx                      # Employee ID & password login form
│   │   │   └── Profile.jsx                    # Employee registration form
│   │   ├── services/
│   │   │   └── api.js                         # Axios instance using VITE_API_URL
│   │   ├── App.css                            # Global & dashboard styles
│   │   ├── App.jsx                            # Session routing & logout handler
│   │   └── main.jsx
│   ├── .env.development                       # Local frontend API URL
│   ├── .env.production                        # Production frontend API URL template
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **MySQL 8.x** running locally or accessible over the network

---

## Local Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/RakshaRd/task-time-manager.git
   cd task-time-manager
   ```

2. **Install backend dependencies:**
   ```bash
   cd backend
   npm install
   ```

3. **Install frontend dependencies:**
   ```bash
   cd ../frontend
   npm install
   ```

---

## Environment Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and fill in your local values:

```env
PORT=5001
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=task_time_manager
DB_PORT=3306
SESSION_SECRET=replace_with_a_long_random_secret
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
```

- `CLIENT_ORIGIN`: Allowed frontend origin for CORS (`http://localhost:5173` for local development).
- `NODE_ENV`: Set to `development` locally (uses HTTP cookies) or `production` when deployed behind HTTPS (`trust proxy`, `secure: true`, `sameSite: "none"`).

### Frontend (`frontend/.env.development` & `frontend/.env.production`)

The Axios client in `frontend/src/services/api.js` reads `import.meta.env.VITE_API_URL`:

- **Development (`frontend/.env.development`):**
  ```env
  VITE_API_URL=http://localhost:5001/api
  ```
- **Production (`frontend/.env.production`):**
  Update `VITE_API_URL` with your hosted backend API URL before building for production. Do not store secrets in frontend environment files.

---

## Database Setup & Migrations

Ensure the MySQL database `task_time_manager` exists with the base `users`, `tasks`, and `task_time_logs` tables (the `sessions` table is created automatically by `express-mysql-session` on server startup).

Run the idempotent migration scripts from the `backend` directory:

1. **Add `password_hash` column to `users` (if not already present):**
   ```bash
   node scripts/migrate_add_password_hash.js
   ```

2. **Add unique email constraint and performance indexes (if not already present):**
   ```bash
   node scripts/migrate_schema_improvements.js
   ```
   This script safely checks `INFORMATION_SCHEMA.STATISTICS` and verifies there are no duplicate emails before adding:
   - `UNIQUE INDEX unique_users_email` on `users(email)`
   - `INDEX idx_tasks_user_status` on `tasks(user_id, status)`
   - `INDEX idx_tasks_user_completed` on `tasks(user_id, completed_at)`
   - `INDEX idx_logs_task_end` on `task_time_logs(task_id, end_time)`

3. **Migrate legacy accounts without passwords (optional):**
   If any existing user records have `password_hash IS NULL`, set their password locally using the administrator CLI (masked input, never exposed over HTTP):
   ```bash
   node scripts/setUserPassword.js
   ```

---

## Running the Application

1. **Start the backend** (runs on port `5001` by default):
   ```bash
   cd backend
   npm run dev
   ```
   Or for standard Node execution without `nodemon`:
   ```bash
   npm start
   ```

2. **Start the frontend** (runs on port `5173` by default):
   ```bash
   cd frontend
   npm run dev
   ```

3. **Additional frontend scripts:**
   ```bash
   npm run build     # Build production bundle into frontend/dist
   npm run lint      # Run ESLint checks
   npm run preview   # Preview the production build locally
   ```

---

## Application Usage

1. **Register or Log In:** Open `http://localhost:5173`. New employees can complete the Profile Registration form; returning employees can click **Login with Employee ID** and sign in with their Employee ID and password.
2. **Create a Task:** Click **+ Create New Task**, enter the task name, optional comment, and expected completion time in minutes.
3. **Track Time:** Click **Start** on a `Pending` task. Use **Pause** to save elapsed time and take a break, **Resume** to continue accumulating time, and **Stop** to finish and mark the task `Completed`. Only one task can be `In Progress` at a time.
4. **Manual Task Entry:** Use **Manual Task Entry** from the sidebar or toolbar to log completed work with explicit start and end timestamps.
5. **Edit Tasks:** Click **Edit** on any task row to update its name or comment without affecting recorded durations.
6. **Review Analytics & Log Out:** View today's Productive Time, Break Time, Completed Tasks, Expected vs Actual comparison, and status breakdown on the Dashboard. Click **Logout** in the sidebar to end the session.
