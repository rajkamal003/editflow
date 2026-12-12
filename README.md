# EditFlow

EditFlow is a full-stack Video Editing Service and Project Management Platform connecting freelance video editors (`admin`) and clients (`client`). Editors manage clients, project pipelines, private raw/final media, consultation schedules, offline & Razorpay test-mode payments, calendar activities, analytics reports, and curated portfolio works; clients get a dedicated portal to submit 6-step editing requests, upload raw clips, book consultations, track progress, request revisions, download deliverables, and settle invoices.

## Features

- **Public Landing Page, Portfolio & Split Auth:** Public home page (`/`) with studio activity ticker, workflow overview, approved portfolio showcase (`/portfolio`), FAQ, configurable contact footer, and split-screen Login, Register, Forgot Password, and Reset Password views.
- **Role-Based Access & Security (`admin` / `client`):** JWT authentication, login protected by single-use server-side SVG text captcha (`6` uppercase letters excluding `I` and `O`, SHA-256 hashed), OTP password reset (`bcryptjs` hashed, 10-minute TTL, 5-attempt limit, 60-second resend cooldown), and strict data isolation by `req.user._id` / linked client account.
- **Admin Video Editor Portal (`/dashboard`, `/clients`, `/projects`, `/appointments`, `/calendar`, `/payments`, `/reports`, `/history`, `/portfolio/manage`):**
  - Dashboard KPIs, 6-month earnings & 7-day activity SVG charts, deadline alerts, upcoming appointments, and notification feed.
  - Client management, feedback/rating tracking, billing totals, and full unified interaction timeline (`/clients/:id`).
  - Table & 4-column drag-and-drop Kanban project board, 12-stage status workflow, embedded revision logs, deliverable uploads, and CSV/PDF invoice exports.
  - Studio availability configuration, double-booking conflict prevention (`409`), Month/Week/Day unified Calendar + custom Activity CRUD.
  - Authorized offline payment recording (full, advance, balance), analytics & saved MongoDB report snapshots, business History archive/restore explorer, and approved Portfolio curation.
- **Client Portal (`/portal`, `/book-video`, `/book-session`, `/payments`):**
  - Multi-step **"Book My Video"** request wizard (service selection, multi-file private raw media uploads with extension & size validation, editing specs, subtitle requirements, delivery specs, review & submit).
  - Real-time IST slot lookup & appointment booking (`/book-session`), 8-stage project progress tracker, private file downloads, revision requests, printable invoices, and Razorpay test-mode checkout with server-side `HMAC-SHA256` signature verification.
- **Persistent Notifications:** Recipient-scoped notification bell in the top bar for new registrations, editing bookings, raw uploads, status changes, revisions, appointments, and payments.

## Technologies Used

- **Database:** MongoDB with Mongoose
- **Backend:** Node.js, Express.js, `multer` (private file uploads), `nodemailer`, built-in `crypto` (Razorpay HMAC & captcha hashing)
- **Frontend:** React with Vite, React Router, and Axios (plain CSS variables + hand-written inline SVGs; zero UI, chart, or icon libraries)
- **Authentication & Validation:** JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `express-validator`
- **Testing:** Jest and Supertest

## Architecture

EditFlow separates `server/src/app.js` from `server/server.js` so integration tests import the Express app directly without opening a listening socket. Private media uploads are saved under `server/uploads/` outside public static serving and streamed only after verifying JWT + project ownership.

```text
editflow/
├── server/
│   ├── server.js              # Loads environment variables, connects to MongoDB, and starts the HTTP server
│   ├── .env.example           # Template for backend environment variables
│   ├── uploads/               # Private raw media & deliverable storage (gitignored, auth-gated)
│   ├── scripts/               # Database seed script (seed.js) for realistic demo editors, client login, & showcase
│   ├── src/
│   │   ├── app.js             # Configures CORS, JSON/rawBody parser, mounts /api/* routes, and attaches error handlers
│   │   ├── config/            # Database connection helper (db.js)
│   │   ├── models/            # Schemas: User, Client, Project, MediaFile, Payment, Appointment, Availability, Activity, PortfolioItem, Report, Notification, PasswordReset
│   │   ├── controllers/       # Route handlers for auth, clients, projects, dashboard, files, client-portal, appointments, activities, payments, reports, portfolio, notifications
│   │   ├── routes/            # Express route modules with express-validator checks and role guards
│   │   ├── middleware/        # auth, requireRole, upload (multer), asyncHandler, validate, errorHandler
│   │   └── utils/             # captcha.js, mailer.js, razorpay.js
│   └── tests/                 # 8 Jest + Supertest integration test suites against isolated *_test DB
└── client/
    ├── index.html             # HTML entry document for Vite
    ├── public/                # Static SVG favicon and local portfolio poster SVGs (public/portfolio/)
    ├── .env.example           # Template for frontend environment variables
    └── src/
        ├── main.jsx           # Mounts React inside BrowserRouter and AuthProvider
        ├── App.jsx            # Role-protected route table and toast provider
        ├── index.css          # Plain CSS design tokens, animated blue sidebar, kanban, calendar, print invoice, footer
        ├── api/               # Axios client with auth interceptors and INR/date/deadline formatters
        ├── context/           # AuthContext for login state, role-based redirects, and session restoration
        ├── components/        # Layout, AuthLayout, HomeSections, ProtectedRoute, NotificationBell, StatusBadge, Icons, Toast, ConfirmDialog
        └── pages/             # Home, Portfolio, Login, Register, ForgotPassword, ResetPassword, Dashboard, Clients, ClientDetail, Projects, ProjectDetail, Invoice, Calendar, Reports, History, Payments, AdminAppointments, AdminPortfolio, ClientPortal, BookVideo, BookSession, Profile
```

## Frontend Routes

| Route | Description | Access |
|---|---|---|
| `/` | Public landing page, studio activity ticker, approved portfolio preview, FAQ & contact footer | Public |
| `/portfolio` | Public Previous Works & Media Gallery (strictly approved items) | Public |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Authentication, captcha login, client registration, and OTP password reset | Public |
| `/dashboard` | Editor dashboard KPIs, 6-month revenue & 7-day activity charts, deadlines, appointments | Protected (`admin`) |
| `/clients`, `/clients/:id` | Client directory, billing summaries, feedback editor & unified interaction timeline | Protected (`admin`) |
| `/projects`, `/projects/:id` | Table/Kanban project management, editing/subtitle specs, deliverable uploads & revisions | Protected (`admin`) |
| `/projects/:id/invoice`, `/portal/projects/:id/invoice` | Printable invoice with recorded payment breakdown (`window.print()`) | Protected (`admin` / `client`) |
| `/appointments` | Admin appointment confirmation, rescheduling & IST availability settings | Protected (`admin`) |
| `/calendar` | Month/Week/Day calendar merging deadlines, appointments & custom activities | Protected (`admin`) |
| `/reports` | Live analytics charts, category breakdown, period filter, CSV/PDF export & snapshots | Protected (`admin`) |
| `/history` | Preserved business history explorer with client/date/archive filters | Protected (`admin`) |
| `/portfolio/manage` | Curate, feature, approve/hide, and delete public portfolio items | Protected (`admin`) |
| `/portal`, `/portal/projects/:id` | Client dashboard tracking 8-step editing progress, files & revision requests | Protected (`client`) |
| `/book-video` | 6-step client video editing submission & multi-file raw media upload wizard | Protected (`client`) |
| `/book-session` | Client consultation & editing session booking with live IST slot availability | Protected (`client`) |
| `/payments` | Offline payment recorder (admin), Razorpay test checkout (client) & payment ledger | Protected (`admin` / `client`) |
| `/profile` | Update user profile and password | Protected (any role) |

## API Overview

All protected endpoints require `Authorization: Bearer <token>`.

| Group | Endpoints | Access |
|---|---|---|
| Health | `GET /api/health` | Public |
| Auth | `GET /captcha`, `POST /register`, `POST /login`, `POST /forgot-password`, `POST /reset-password`, `GET /me`, `PUT /profile`, `PUT /password` | Public / Protected |
| Clients | `GET /api/clients`, `POST /`, `GET /:id` (with summary, payments, appointments, files, timeline), `PUT /:id`, `DELETE /:id` | Protected (`admin`) |
| Projects | `GET /api/projects`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `POST /:id/revisions`, `DELETE /:id/revisions/:revisionId` | Protected (`admin`) |
| Dashboard | `GET /api/dashboard` (deadlines, earnings, weekly activity, totals, appointments, notifications) | Protected (`admin`) |
| Client Portal | `GET /api/client-portal/projects`, `POST /requests`, `GET /projects/:id`, `POST /projects/:id/revisions` | Protected (`client`) |
| Files | `POST /api/files/upload`, `GET /project/:projectId`, `GET /:id/download`, `DELETE /:id` | Protected (owner-scoped) |
| Appointments | `GET /availability`, `PUT /availability`, `GET /slots?date=YYYY-MM-DD`, `GET /`, `POST /`, `PATCH /:id` | Protected (role-scoped) |
| Activities | `GET /api/activities`, `POST /`, `PUT /:id`, `DELETE /:id` | Protected (`admin`) |
| Payments | `GET /config`, `GET /`, `GET /project/:projectId`, `POST /offline` (admin), `POST /razorpay/order`, `POST /razorpay/verify`, `POST /razorpay/webhook` | Protected + signed webhook |
| Reports & History | `GET /api/reports/analytics`, `GET /history`, `GET /`, `POST /`, `DELETE /:id` | Protected (`admin`) |
| Portfolio | `GET /api/portfolio` (public approved only), `GET /admin`, `POST /`, `PUT /:id`, `DELETE /:id` | Public / Protected (`admin`) |
| Notifications | `GET /api/notifications`, `PATCH /:id/read`, `PATCH /read-all` | Protected (recipient-scoped) |

## Setup and Installation

### Prerequisites

- Node.js (v18+ recommended, for native `fetch` in Razorpay REST calls)
- MongoDB running locally on `127.0.0.1:27017` (or a valid MongoDB URI)

### 1. Clone and install

```bash
git clone https://github.com/rajkamal003/editflow.git
cd editflow

cd server
npm install

cd ../client
npm install
```

### 2. Configure environment variables

Create `server/.env` from `server/.env.example`:

- `PORT`: Express server port (`5000`).
- `MONGO_URI`: Primary MongoDB connection string (e.g. `mongodb://127.0.0.1:27017/editflow`).
- `MONGO_URI_TEST`: Isolated test database URI; must end with `_test` (e.g. `mongodb://127.0.0.1:27017/editflow_test`).
- `JWT_SECRET`: Secret key used to sign JWT tokens.
- `JWT_EXPIRES_IN`: JWT expiry window (`7d`).
- `MAX_UPLOAD_MB`: Maximum per-file upload limit in MB (`100`). Files are validated by MIME/extension and stored locally in `server/uploads/`.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`: Optional SMTP settings for OTP emails. If unset in non-production mode, `mailer.js` prints OTP text directly in the server console.
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`: Optional Razorpay **Test Mode** credentials (`rzp_test_...`). Leave empty if you do not have Razorpay test keys yet; online checkout stays cleanly disabled rather than simulating fake transactions.

Create `client/.env` from `client/.env.example`:

- `VITE_API_URL`: Backend base URL (`http://localhost:5000/api`).
- `VITE_CONTACT_EMAIL`: Public studio contact email displayed in the footer.
- `VITE_SOCIAL_LINKEDIN`, `VITE_SOCIAL_INSTAGRAM`, `VITE_SOCIAL_YOUTUBE`, `VITE_SOCIAL_GITHUB`: Optional social profile URLs for the landing footer.

### 3. Seed realistic demo data (local dev)

From `server/`:

```bash
npm run seed
```

This refuses to run if `NODE_ENV === 'production'` or on `_test` databases, clears existing `@editflow.demo` data cleanly, and seeds:
- **Admin editors (`role: 'admin'`):** `ananya.reddy@editflow.demo` (10 clients, 12 projects, payments, availability, appointments, report snapshot, 6 approved + 1 unapproved portfolio items), `rohan.mehta@editflow.demo`, and `meera.iyer@editflow.demo`.
- **Client portal demo (`role: 'client'`):** `sneha.kapoor@editflow.demo`.
- **Demo password (for local demo use only):** `Demo@1234`.

## How to Run

Start the backend API (`server/`):

```bash
npm run dev
```

Start the React frontend (`client/`):

```bash
npm run dev
```

- Backend API: `http://localhost:5000` (`/api/health`)
- Frontend App: `http://localhost:5173`

Run automated backend tests (`server/`):

```bash
npm test
```

## Screenshots

No screenshot image files exist in `docs/screenshots/` yet. Add PNG or JPG screenshots to `docs/screenshots/` and embed them here before submission.

## Testing

- **Automated backend tests:** `52` Jest + Supertest integration tests across `8` suites (`auth.test.js`: 16, `clients.test.js`: 8, `projects.test.js`: 12, `dashboard.test.js`: 3, `files.test.js`: 4, `appointments.test.js`: 3, `paymentsAndReports.test.js`: 3, `portfolioAndNotifications.test.js`: 3), executed against an isolated `editflow_test` database (`mailer.js` mocked; Razorpay REST order `fetch` mocked in payment signature tests).
- **Frontend verification:** `npm run lint` (`oxlint`, `0` errors) and `npm run build` (`vite build`, `116` modules) compile cleanly.

## Known Limitations

- **Local file storage:** Uploaded raw media and deliverables are stored on the server filesystem (`server/uploads/`). For multi-instance or cloud deployment, plug in S3-compatible object storage behind the same `MediaFile` metadata model.
- **Razorpay test credentials required:** Interactive Razorpay checkout requires real Razorpay Test Mode keys (`rzp_test_...`) in `server/.env`. Authorized offline payment recording and printable invoices work without external keys.
- **Custom SVG captcha:** Login uses an in-memory SHA-256 SVG captcha (`Map`) for simplicity; production deployments should swap in a managed service such as reCAPTCHA or Turnstile.
- **No frontend E2E tests or pagination:** Frontend flows were verified via production builds and live browser/API checks rather than Playwright/Vitest suites, and list endpoints return unpaginated datasets.

## AI Development Experience

### CodeZero Usage Log

> Pending user notes: replace the placeholder rows below with your real CodeZero tasks before submission.

| # | What I asked CodeZero | What I verified myself | Outcome |
|---|---|---|---|
| 1 | [Fill in Task 1] | [Fill in verification] | [Fill in outcome] |
| 2 | [Fill in Task 2] | [Fill in verification] | [Fill in outcome] |
| 3 | [Fill in Task 3] | [Fill in verification] | [Fill in outcome] |

### Other AI Tools Used

Besides CodeZero, I used general AI assistants for scaffolding, generating tests and clarifying concepts. I reviewed the code and can explain each part of the project.
