# Expense Tracker Pro

A full-stack personal finance dashboard for tracking income and expenses, setting budgets, visualizing spending, and managing recurring transactions.

## Features

- Account registration and login with JWT authentication
- Add, edit, search, sort, and delete transactions
- Weekly, monthly, and yearly recurring transactions
- Monthly budget with visual progress and over-budget alerts
- Expense breakdown and six-month trend charts
- Rule-based spending insights
- Dark and light themes
- CSV export and JSON backup/restore
- Offline app shell with a service worker
- Responsive desktop and mobile interface

## Tech Stack

- **Frontend:** HTML, CSS, vanilla JavaScript, Chart.js
- **Backend:** Node.js, Express
- **Database:** SQLite with `better-sqlite3`
- **Authentication:** JWT and bcrypt
- **Security:** Helmet, CORS allowlist, rate limiting, input validation

## Project Structure

```text
Expense-Tracker/
├── Expense-tracker/
│   ├── backend/
│   │   ├── server.js
│   │   ├── src/
│   │   │   ├── db/
│   │   │   ├── middleware/
│   │   │   ├── routes/
│   │   │   └── services/
│   │   └── package.json
│   └── frontend/
│       ├── index.html
│       ├── login.html
│       ├── register.html
│       ├── style.css
│       ├── js/
│       ├── manifest.json
│       └── service-worker.js
├── script.js
└── style.css
```

The root-level `script.js` and `style.css` are part of the browser-only app variant. The main full-stack application is under `Expense-tracker/`.

## Run Locally

### 1. Start the backend

Requirements: Node.js 18+ and npm.

```bash
cd Expense-tracker/backend
npm install
cp .env.example .env
npm start
```

The API runs at `http://localhost:4200` by default.

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Set the generated value as `JWT_SECRET` in `backend/.env`, and keep the `.env` file out of source control.

For a development server with automatic restarts:

```bash
npm run dev
```

To create the optional demo account and sample data:

```bash
npm run seed
```

### 2. Start the frontend

Open a second terminal:

```bash
cd Expense-tracker/frontend
python3 -m http.server 5800
```

Visit `http://localhost:5800/login.html` to register or log in.

## Environment Variables

Configure `Expense-tracker/backend/.env`:

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | API port | `4200` |
| `NODE_ENV` | Environment mode | `development` |
| `JWT_SECRET` | Secret used to sign authentication tokens | Required |
| `JWT_EXPIRES_IN` | Login session duration | `7d` |
| `CORS_ORIGIN` | Comma-separated frontend origins | `http://localhost:5800` |
| `DB_PATH` | SQLite database location | `./data/expense-tracker.db` |
| `AUTH_RATE_LIMIT_MAX` | Auth attempts per 15-minute window | `10` |
| `API_RATE_LIMIT_MAX` | API requests per 15-minute window | `300` |

## API Overview

| Area | Example endpoints |
| --- | --- |
| Authentication | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Transactions | `GET /api/transactions`, `POST /api/transactions`, `PUT /api/transactions/:id`, `DELETE /api/transactions/:id` |
| Budget | `GET /api/budget`, `PUT /api/budget` |
| Backup | `GET /api/export`, `POST /api/import` |

Protected routes require a bearer token:

```http
Authorization: Bearer <token>
```

## Data Storage

The backend uses one SQLite database file at `Expense-tracker/backend/data/expense-tracker.db` by default. The schema is applied automatically when the server starts. The frontend stores authentication state in the browser and sends all protected requests to the API.

## Deployment

### Backend

Deploy `Expense-tracker/backend` to a Node.js host and provide the environment variables above. Mount persistent storage for the database file so it survives restarts and redeployments.

### Frontend

Deploy `Expense-tracker/frontend` to any static host. Update `frontend/js/config.js` so the API base URL points to your deployed backend:

- For local development, use `http://localhost:4200/api`.
- For same-origin deployments, use `/api`.

## Testing

This repository currently does not include an automated test suite. Validate changes by starting both servers, registering an account, and exercising the main flows:

- Login and registration
- Income and expense creation and editing
- Search and pagination
- Monthly budget updates
- Recurring transactions
- CSV export
- JSON backup and restore
- Dark and light themes

## Security Notes

- Use a strong, unique `JWT_SECRET` in production.
- Restrict `CORS_ORIGIN` to the deployed frontend origin.
- Serve the application over HTTPS.
- Back up the SQLite database regularly.
- The demo account, if seeded, is for development only and must not be used in production.

## Contributing

1. Fork the repository.
2. Create a feature branch.
3. Make and test your changes.
4. Open a pull request with a clear summary and verification steps.

## License

License information is not currently specified in this repository.
