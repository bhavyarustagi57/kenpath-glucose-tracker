# Sweety · Blood Glucose Tracker

A small full-stack app for logging a person's blood glucose readings. A user can create an account, record one reading in each of four meal slots per day, and review daily, month-to-date, and previous-month reports.

- **Backend:** Node.js, Express, PostgreSQL
- **Frontend:** React, Vite, plain CSS, an SVG trend chart
- **Password storage:** bcrypt hashes; passwords are never stored in plain text
- **Tests:** Node's built-in test runner

## Screenshots

![Log in](docs/screenshots/login.png)

![Dashboard](docs/screenshots/dashboard.png)

## Requirements

- Node.js 20.19 or newer in the 20.x line, or 22.12 or newer
- PostgreSQL 13 or newer
- npm 9 or newer

## Run locally

1. Create a database: `createdb glucose_tracker`.
2. Copy `server/.env.example` to `server/.env`. Set `DATABASE_URL` and replace `SESSION_SECRET` with a long random value. For example: `openssl rand -base64 48`.
3. From the project root, install packages: `npm install`.
4. Apply the schema and create the demo account: `npm run db:migrate`.
5. Add sample readings to the demo account: `npm run db:seed`.
6. Start the API and UI in two terminals: `npm run dev:server` and `npm run dev:client`.
7. Open `http://localhost:5173`.

The Vite server proxies `/api` to the Express API at `http://localhost:4000`. For a single-port run, use `npm run build` then `npm start` from the root.

### Demo login

- Email: `demo@kenpath.dev`
- Password: `SweetyDemo2026!`

The demo account and readings are sample data. `npm run db:seed` resets only that account's readings and repopulates the demo set.

For a disposable visual preview without a local PostgreSQL service, run `npm run preview:memory`. It uses an in-memory PostgreSQL-like test database, resets on exit, and is not a substitute for the PostgreSQL setup above.

## Features

- Sign up and log in with name, email, and password.
- Passwords are stored as bcrypt hashes. Sessions use a signed, HTTP-only, same-site cookie. Set `SESSION_SECRET` to a unique random value before deployment; HTTPS is required in production so the cookie is marked Secure.
- Each reading belongs to the signed-in user. API list, edit, delete, and report queries are scoped by that user's id.
- Four meal slots: Morning (fasting), After breakfast, After lunch, and After dinner.
- A database unique index prevents two readings in the same slot on the same date. The four-slot set and uniqueness rule cap each user at four readings per day.
- Values must be whole numbers from 40 to 600 mg/dL. Notes are optional and up to 500 characters.
- Reports show count, average, lowest, and highest for the selected day, month-to-date through the selected date, and the whole previous month.
- The daily report lists readings by meal slot. The trend chart shows recent readings and marks the 70–180 mg/dL range.

## API

All API routes use JSON. Reading and report routes require a signed-in session.

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Create an account and start a session |
| `POST` | `/api/auth/login` | Verify credentials and start a session |
| `GET` | `/api/auth/me` | Return the signed-in account |
| `POST` | `/api/auth/logout` | Clear the session cookie |
| `GET` | `/api/readings?limit=100` | List the user's recent readings |
| `POST` | `/api/readings` | Add a reading: `value`, `date` (`YYYY-MM-DD`), `slot`, optional `note` |
| `GET` | `/api/readings/reports?date=YYYY-MM-DD` | Return daily, month-to-date, and previous-month reports |
| `GET` | `/api/readings/:id` | Read one of the user's readings |
| `PUT` | `/api/readings/:id` | Edit one of the user's readings |
| `DELETE` | `/api/readings/:id` | Delete one of the user's readings |

The database enforces allowed slots, value bounds, user ownership, and one reading per slot per day. The API returns a clear `409` if a slot is already filled.

## Data model

- `users`: unique email, display name, bcrypt password hash.
- `readings`: owner, calendar date, meal slot, value, optional note, and timestamps. A unique index covers `(user_id, reading_date, slot)`.
- `measured_at` is stored at a representative UTC time for the meal slot, so the trend chart has a stable order. The calendar date and meal slot are the source of truth shown in reports.

## Tests

Run `npm test` from the project root. The tests cover reading/date/slot validation, signup and login input validation, and session signature and expiry checks.

## Notes

- The task does not specify a timezone or an exact clock time for a meal slot. The app treats the selected calendar date as its own date and uses a representative UTC slot time only for chart ordering.
- Password reset, email verification, rate limiting, and password-change flows are outside this demo's scope. A deployment should add these before real patient data is used.
- Seed data is fictional. This demo is not a medical device and does not provide medical advice.
