# Walkthrough

A reading guide for this project: what each part does, why it is built that
way, and what to say about it. Written to be read top to bottom in about ten
minutes.

## 1. The shape of the app

```
Browser (React)  --HTTP/JSON-->  Express  --SQL-->  PostgreSQL
```

- React renders the form, the chart, the stats and the history table.
- Express exposes a REST API under `/api`, validates input and talks to
  Postgres.
- Postgres holds one table, `readings`.

Two npm workspaces, `server` and `client`, sit under one root `package.json`.
`npm install` at the root installs both; `npm run dev:server` and
`npm run dev:client` start them separately. In development Vite proxies
`/api/*` to port 4000, so the browser sees a single origin and there is no CORS
setup. For a single-port deployment, `npm run build` then `npm start` lets
Express serve the built front end itself.

## 2. Following one request end to end

Take "user adds a reading of 112 mg/dL".

1. `ReadingForm.jsx` keeps the value, the `datetime-local` string and the note
   in local state. On submit it runs the same basic checks the server runs
   (whole number, 20-600, a time is set) so obvious mistakes are caught without
   a round trip.
2. `format.js` converts `2026-12-19T08:05` (a local wall-clock string) into an
   ISO 8601 UTC timestamp with `new Date(value).toISOString()`.
3. `api.js` sends `POST /api/readings` with a JSON body and turns any non-2xx
   response into an `ApiError` that carries the server's per-field messages.
4. `routes/readings.js` calls `validateReadingInput(req.body)`. That returns
   `{ ok: true, value: { value, measuredAt: Date, note } }` or
   `{ ok: false, errors }`. On failure the route throws
   `new HttpError(400, 'Some fields are invalid.', errors)`.
5. The insert is parameterised:

   ```sql
   INSERT INTO readings (value_mgdl, measured_at, note)
        VALUES ($1, $2, $3)
     RETURNING id, value_mgdl, measured_at, note, created_at, updated_at
   ```

   `RETURNING` means the API answers with the row the database actually
   stored, including the generated `id` and timestamps, instead of guessing
   them in JavaScript.
6. `toApi(row)` maps snake_case columns to the camelCase JSON shape the client
   uses, and turns `Date` objects into ISO strings. The route answers `201`
   with `{ reading: {...} }`.
7. `App.jsx` reloads the list and the stats, so the new row appears in the
   table and the chart without any client-side cache to keep in sync.

Reading a list, editing and deleting follow the same path; only the SQL and the
status code change.

## 3. File by file

### Server

- **`src/index.js`** starts the listener and closes both the HTTP server and
  the connection pool on `SIGINT`/`SIGTERM`, so a restart does not leave
  connections behind.
- **`src/app.js`** builds the Express app: JSON body parsing with a 16 kB
  limit, the health check, the readings router, a JSON 404 for unknown `/api`
  routes, static serving of `client/dist` when it exists, and the error
  handler last. It is separate from `index.js` so the app can be imported
  without opening a port (useful for HTTP tests later).
- **`src/db.js`** owns a single `pg` `Pool` (max 10 connections) and exports a
  `query(text, params)` helper. Every caller goes through it, which is what
  keeps parameterised queries the default rather than a habit.
- **`src/validation.js`** is the heart of the input handling: pure functions,
  no Express, no database. `validateReadingInput`, `validateListQuery`,
  `validateStatsQuery` and `parseId`. Each returns an `ok` result rather than
  throwing, so a route decides the HTTP status.
- **`src/errors.js`** holds `HttpError` (status + message + optional field
  errors) and `asyncHandler` (wraps an async route so a rejected promise
  reaches Express's error handler instead of becoming an unhandled rejection).
- **`src/constants.js`** keeps the limits in one place: value range, target
  range, note length, default and maximum page size, default stats window.
- **`src/routes/readings.js`** is the REST surface: five handlers plus `toApi`.
- **`db/schema.sql`** is the schema, written idempotently
  (`CREATE TABLE IF NOT EXISTS`) so `db:migrate` can be re-run.
- **`db/migrate.js`** reads the SQL file and runs it inside a transaction:
  either the whole schema lands or nothing does.
- **`db/seed.js`** truncates the table and inserts 27 readings spread over the
  last two weeks, with a few values deliberately outside 70-180 so the chart
  and the stats have something to show. Times are offsets from "now" so the
  data is always recent.
- **`tests/validation.test.js`** covers the validation rules with
  `node:test`: boundaries, fractional values, future timestamps, note
  trimming, multiple errors, junk bodies.

### Client

- **`src/main.jsx`** mounts `<App />` into `#root`.
- **`src/App.jsx`** owns the data: one `load()` that fetches readings and stats
  together with `Promise.all`, loading/error state, and which reading is being
  edited. It passes callbacks down; components do not fetch on their own.
- **`src/api.js`** is the only file that calls `fetch`. It sets the JSON
  content type only when there is a body, returns `null` for `204`, and throws
  `ApiError(message, status, fields)` for anything else.
- **`src/format.js`** holds the date helpers: display formatting,
  `datetime-local` conversion in both directions, and `rangeStatus(value)` for
  low / in-range / high styling.
- **`src/components/ReadingForm.jsx`** is one form for create and edit. The
  parent passes `initialReading` and re-mounts with a `key`, so the local state
  always starts from the right values without an effect that syncs props into
  state. Server field errors land next to the fields that caused them.
- **`src/components/ReadingChart.jsx`** is a hand-written SVG line chart: a
  target band, grid lines every 40 mg/dL, a polyline, one circle per reading
  with a `<title>` tooltip. The y domain grows to fit the data but never hides
  the target range.
- **`src/components/ReadingList.jsx`** renders the table, a coloured pill per
  value and Edit/Delete buttons. Deleting asks for confirmation first.
- **`src/components/StatsBar.jsx`** shows the seven-day summary: average,
  count, percentage in range, low and high.
- **`src/styles.css`** is plain CSS with custom properties, a two-column layout
  that collapses under 820px, and a table that scrolls horizontally on narrow
  screens.

## 4. Decisions worth defending

**Validation as pure functions, separate from routes.** It is the part most
likely to change and the part worth testing. Returning `{ ok, errors }` instead
of throwing keeps the route in control of the HTTP status and makes "report
every bad field at once" trivial.

**Parameterised SQL everywhere.** `pg` sends the query text and the values
separately, so a note containing a quote is data, not SQL. The only strings
interpolated into a query are the fixed column list and the `WHERE` clauses the
code itself builds; the values are always `$n`.

**One error handler, one error shape.** `HttpError` for expected failures,
`asyncHandler` so async routes cannot silently swallow a rejection, and a
translation layer for malformed JSON, oversized bodies and the Postgres codes
that mean bad input (`23514` check violation, `22P02` invalid text
representation, `22007`/`22008` bad dates). Everything else is logged and
answered with a generic 500.

**The database is the last line of defence.** The `CHECK` constraints mirror
the API's rules. If a bug ever wrote around the API, the table still refuses a
value of 900 or a 900-character note.

**`TIMESTAMPTZ` plus ISO strings on the wire.** The database stores an instant,
the API sends ISO 8601 UTC, and the browser formats it in the user's timezone.
The one place that needs care is `datetime-local`, which is a local wall-clock
string: `toDatetimeLocalValue` and `fromDatetimeLocalValue` in `format.js` are
the only conversions in the app.

**Reload after every mutation.** Small app, one source of truth: after a
create, edit or delete the client refetches the list and the stats. No
optimistic updates to reconcile, no cache to invalidate, and the chart, table
and stats can never disagree.

**No chart library and no ORM.** Both would be defensible on a bigger app; here
they would add dependencies without removing real work. The SVG chart is
explicit about what it draws, and the SQL is short enough to read.

**PUT replaces the resource.** The form submits every field, so a full replace
is the honest semantic; clearing the note and saving really does clear it.
`updated_at` is set in the same statement, so the audit trail does not depend
on a trigger.

## 5. Things to be ready to answer

**Why not `PATCH`?** The client always has the whole reading in the form, so a
partial update would add a second code path for no benefit. If another client
needed to update one field, `PATCH` with per-field validation would be the
addition, and `validateReadingInput` would gain a "partial" mode.

**How would you add pagination?** A cursor on `(measured_at, id)`:
`WHERE (measured_at, id) < ($1, $2) ORDER BY measured_at DESC, id DESC LIMIT $3`,
returning the last row's pair as `nextCursor`. Offset pagination drifts when
rows are inserted between pages.

**What happens if two people edit the same reading?** Last write wins. A
`version` column or an `updated_at` check in the `WHERE` clause would turn that
into a `409 Conflict`. The app is single-user today, so it was not worth the
extra field.

**Where would auth go?** A `users` table, a `user_id` column on `readings`, and
a middleware that resolves the session user and puts `req.user` in front of the
routes. Every query gets `AND user_id = $n`, and the index becomes
`(user_id, measured_at DESC)`. Authorisation matters as much as
authentication: `GET /api/readings/:id` must not return someone else's row, so
the `WHERE` clause needs the user id, not just the id.

**Why is the value an integer?** Meters report whole mg/dL, and integers make
"between 20 and 600" a clean constraint. Supporting mmol/L would mean either a
unit column with conversion on read or storing a scaled integer; a float would
invite rounding bugs in averages.

**How are errors surfaced in the UI?** Load failures render an alert above the
history. Field errors from the server render under the matching input, because
`ApiError.fields` carries the same keys the form uses. A failed delete shows
its message and leaves the row in place.

**What would you test next?** HTTP-level tests for the routes against a
throwaway database (status codes, error bodies, 404s), then a test for the
`toApi` mapping and the stats SQL, which is the query with the most arithmetic
in it.

## 6. Demo script

1. `npm run db:migrate && npm run db:seed`, then start both servers.
2. Show the chart and the seven-day stats: the seeded data has a low (61) and a
   high (208), both visible in the band.
3. Type 900 into the value field and submit: the form blocks it with the range
   message before any request goes out. Then show the same rule enforced by the
   API, which the browser cannot bypass:

   ```bash
   curl -X POST http://localhost:4000/api/readings \
     -H 'Content-Type: application/json' \
     -d '{"value":900,"measuredAt":"2026-01-01T08:00:00Z"}'
   ```

   The response is a `400` with the message against the `value` field.
4. Add a valid reading, then edit its note and save.
5. Delete it, confirming the dialog.
6. Run `npm test` to show the validation suite.
7. Show the single-port build: `npm run build && npm start`, open :4000.
