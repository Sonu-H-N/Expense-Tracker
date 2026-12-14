# Expense Tracker Pro

Track income and expenses, set a monthly budget, see where your money
goes with charts and plain-language insights, and export or back up
your data any time.

This was upgraded from a single-user, browser-only demo (all data in
`localStorage`, no accounts) into a real client/server application
with multi-user accounts, a persistent database, and a secured API.

---

## Architecture

```
expense-tracker-pro/
├── backend/                 Node.js + Express + SQLite API
│   ├── server.js            App entrypoint, security middleware
│   └── src/
│       ├── db/                schema.sql, connection, seed script
│       ├── middleware/         auth (JWT), validation, error handling
│       ├── routes/             auth, transactions, budget
│       └── services/           (none needed — kept intentionally lean)
│
└── frontend/                Static HTML/CSS/vanilla JS (no build step)
    ├── index.html            Dashboard
    ├── login.html / register.html
    ├── style.css             Design system (unchanged visual identity)
    ├── js/
    │   ├── api.js              fetch wrapper, session storage
    │   ├── ui.js                toasts, confirm dialogs, formatters
    │   ├── app.js                dashboard logic
    │   └── login.js / register.js
    └── service-worker.js       offline app-shell caching (PWA)
```

**Why this stack:** the original was vanilla HTML/CSS/JS with no
backend — a real personal-finance app needs data that survives a
cleared browser and works across devices. The frontend stays
framework-free; the backend is Express + `better-sqlite3`, a
single-file database with nothing extra to provision.

---

## Running it locally

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env       # then edit JWT_SECRET (see below)
npm run seed                 # optional: demo account with sample data
npm start                    # http://localhost:4200
```

Generate a real secret instead of the placeholder:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The server refuses to start if `JWT_SECRET` is left as the placeholder.

### 2. Frontend

```bash
cd frontend
python3 -m http.server 5800     # or: npx serve .
```

Open `http://localhost:5800/login.html`. `frontend/js/config.js`
points the UI at `http://localhost:4200/api` on localhost, and at
`<same-origin>/api` otherwise — edit it if your deployment differs.

### 3. Log in

Register a new account, or use the seeded demo account:

```
demo@expensetracker.app / demo1234
```

---

## Environment variables (`backend/.env`)

| Variable | Purpose | Required |
|---|---|---|
| `PORT` | API port | No (default 4200) |
| `NODE_ENV` | `development` or `production` | No |
| `JWT_SECRET` | Signs auth tokens — must be a long random string | **Yes** |
| `JWT_EXPIRES_IN` | Session length, e.g. `7d` | No (default `7d`) |
| `CORS_ORIGIN` | Comma-separated allowed origins for the frontend | **Yes** in production |
| `DB_PATH` | SQLite file location | No (default `./data/expense-tracker.db`) |
| `AUTH_RATE_LIMIT_MAX` | Login/register attempts per 15 min per IP | No (default 10) |
| `API_RATE_LIMIT_MAX` | General API requests per 15 min per IP | No (default 300) |

No secrets are hardcoded anywhere — `.env` is gitignored, and
`.env.example` documents every variable without real values.

---

## Database

SQLite via `better-sqlite3`, one file (`backend/data/expense-tracker.db`).
The schema applies automatically and idempotently on every server
start. Two tables:

- **users** — name, email (unique), bcrypt hash, and `monthly_budget`
  (kept on the user row rather than a separate table, since this app
  has exactly one budget per person, not per category)
- **transactions** — belongs to a user; description, amount, type
  (income/expense), category, date; indexed by user+date and
  user+category for fast filtering

---

## What was added

### Real accounts & persistence
The original had no login at all — everything lived in one browser's
`localStorage` and vanished if it was cleared. Now: registration,
bcrypt-hashed passwords, JWT sessions, and every API route scoped to
`req.user.id`, so your data follows your account instead of your browser.

### Two bugs fixed

**The monthly budget never actually reset.** The original compared
your budget against *all-time* expenses, so after the first month the
progress bar and "remaining" figure were meaningless — a ₹15,000
budget would show as blown forever once you'd spent that much in
total, even in month four. Fixed to compare against the current
calendar month's spend only.

**The service worker was silently caching API responses.** This one
surfaced during testing: the offline-support service worker used a
cache-first strategy for *every* GET request, which included calls to
the backend. Edit or delete a transaction, and the very next fetch for
the same list could be served from the browser's cache instead of the
network — the UI would keep showing the old amount even though the
server had the correct one. Fixed by excluding `/api/` calls from the
cache-first strategy (plus `Cache-Control: no-store` on the server and
`cache: "no-store"` on the client, so this can't quietly regress).

### Two documented "future enhancements," now built
The original README listed these under Future Enhancements — both are
implemented:
- **Edit transactions in place** — click the pencil icon on any row to
  load it back into the form, make changes, and save, instead of only
  being able to delete and re-add.
- **Monthly trend charts** — a second chart showing income vs. expense
  over the last 6 months, alongside the existing category breakdown.

### Explicit income/expense type
The original used amount sign (positive/negative) to distinguish
income from expense — easy to mistype. Replaced with an explicit
Income/Expense toggle in the form; the backend validates `type` as
one of the two values.

### Search, sort, pagination
The transaction list now supports server-side search and pagination
instead of rendering every row from an in-memory array — matters once
you've logged a few hundred transactions. Filter the list to income or
expenses while keeping search and pagination active.

### Insights
A small rule-based panel (not AI — deterministic, computed from your
own data) surfacing your biggest expense category, your savings rate,
and a note if you're over budget.

### Backup & restore, still fully supported
CSV export and JSON backup work as before. Restore now goes through
the API: it replaces *your own* account's data (never anyone else's),
inside a database transaction so a bad restore can't leave things
half-updated, and confirms with you first since it's destructive.

### Security hardening
- Passwords hashed with bcrypt (cost factor 12), never logged
- JWT-based auth on every protected route
- `helmet` for standard security headers
- CORS locked to an explicit origin allowlist (env-configured)
- Rate limiting: tighter on auth endpoints, looser on general API use
- Input validation (`express-validator`) on every write endpoint, with
  field-level error messages surfaced in the UI
- Centralized error handler — logs full detail server-side, never
  leaks stack traces or internals to the client
- No secrets in source control

### Resilience
Chart rendering depends on a third-party CDN (Chart.js). If it fails
to load — blocked network, ad-blocker, offline — the rest of the
dashboard still works fully; the chart cards just show a short
explanatory note instead of breaking the page.

---

## Known limitations / recommended next steps

- **Single SQLite file** — fine for personal use; for a hosted
  multi-tenant product, Postgres would handle concurrent writes better.
- **No password reset flow** — needs an email provider (Resend, SES).
- **Budget is a single overall number**, not per-category — the
  original app's design, kept intentionally simple; per-category
  budgets (like a "Food: ₹5,000/mo" limit) would be a natural next step.
- **No automated test suite** — verified manually during this upgrade
  via curl (API) and Playwright (UI flows, including tracing network
  requests to catch the caching bug above); Jest/Supertest and
  Playwright test suites would help long-term.
- **No CI/CD config.**

---

## Deploying

- **Backend**: any Node host (Render, Railway, Fly.io, a VPS). Set the
  env vars above; mount a persistent volume for `data/`.
- **Frontend**: any static host (Netlify, Vercel, GitHub Pages, S3+CDN).
  Update `frontend/js/config.js` to point at your deployed backend, or
  serve both behind one reverse-proxied domain.
