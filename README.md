<p align="center">
  <img src="docs/images/readme-hero.svg" alt="L.A.C. Driving School — A clearer road. A connected school. Public website and school operations, together." width="100%" />
</p>

<p align="center">
  <strong>A welcoming website up front. A connected school workspace behind it.</strong><br />
  Lessons, schedules, packages, and student progress in one driving school management app.
</p>

<p align="center">
  <a href="https://lac.kentonbell.workers.dev">Visit the website ↗</a>
  &nbsp;·&nbsp;
  <a href="#run-locally">Run locally</a>
  &nbsp;·&nbsp;
  <a href="docs/demo.md">Demo walkthrough</a>
  &nbsp;·&nbsp;
  <a href="#documentation">Documentation</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_19-183e34?style=flat-square&amp;logo=react&amp;logoColor=c4e782" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-183e34?style=flat-square&amp;logo=typescript&amp;logoColor=c4e782" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Neon_Postgres-183e34?style=flat-square&amp;logo=postgresql&amp;logoColor=c4e782" alt="Neon Postgres" />
  <img src="https://img.shields.io/badge/Cloudflare_Workers-183e34?style=flat-square&amp;logo=cloudflare&amp;logoColor=f2ce72" alt="Cloudflare Workers" />
  <img src="https://img.shields.io/badge/Installable_PWA-a6d9d8?style=flat-square" alt="Installable PWA" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-c4e782?style=flat-square&amp;labelColor=183e34" alt="MIT License" /></a>
</p>

## Built around the school day

L.A.C. combines a public driving school website with a database-backed operations prototype developed for **CMPT 339**. Prospective students can explore lessons, prices, pickup points, and policies. Signed-in students and staff get workspaces for the day-to-day work of learning, teaching, and running the school.

The public site uses the client's supplied artwork and school information. Its cream, pine green, and lime palette carries through the booking experience and role-specific workspaces.

| Part of the app | What it brings together |
| --- | --- |
| **Public website** | Class 5/7 and Class 4 Restricted services, lesson packages, road test options, hours, FAQs, policies, and pickup locations across the Lower Mainland. |
| **Student workspace** | Self-registration, available lesson slots, bookings, package balances, change requests, lesson progress, shared feedback, and an inbox. |
| **Driver & instructor workspaces** | Teaching schedules, session rosters, time-off requests, attendance, and per-student feedback. |
| **Admin workspace** | Student and staff records, login provisioning, approval queues, group sessions, payments, reports, and demo data controls. |
| **Optional assistants** | School information and account-scoped lookups for schedules, balances, availability, and student history, using Gemini to select supported read-only operations. |
| **Mobile experience** | Responsive layouts, an installable PWA, in-app reminders, and downloadable calendar events. |

## From booking to progress

<p align="center">
  <img src="docs/images/readme-journey.svg" alt="The lesson journey: choose a service and pickup point; book an available staff slot; attend the lesson and record attendance; review feedback and remaining package lessons." width="100%" />
</p>

1. **Find the right lesson.** Browse assessments, regular and extended lessons, Class 4 preparation, road test packages, or vehicle rental.
2. **Book an available time.** Sign in or create a student account, choose a service and pickup point, and select a slot that fits staff availability. Eligible package lessons reserve a unit of entitlement.
3. **Handle changes together.** Requests that need review, including late cancellations, rescheduling, group sessions, and staff time off, appear in the admin approval queue.
4. **Keep the learning history.** Staff record attendance and feedback per student. Students see shared feedback and package progress; private staff notes remain restricted.

Group sessions keep a shared roster while recording each student's attendance and feedback separately. Payments received outside the app can be recorded against student balances.

## A database that protects the schedule

The PostgreSQL schema is central to this project. It models students, instructors, services, packages, purchases, lessons, availability, accounts, and feedback, with additional tables for group attendance, approvals, payments, and sign-in.

- **Prevent overlapping lessons.** Exclusion constraints protect student and instructor schedules; workspace booking operations also coordinate group attendees.
- **Keep package counts consistent.** Scheduled lessons reserve entitlement. Completed and no-show lessons consume it. Cancelled lessons release it.
- **Preserve purchase history.** Purchases snapshot their service, allowance, and price so later catalog changes do not rewrite the terms of an earlier sale.
- **Keep records connected.** Foreign keys and constraints enforce valid references, durations, statuses, and purchase ownership. Referenced history is protected from deletion.
- **Use the school's local context.** Schedules use `America/Vancouver`; monetary values are CAD and stored as exact decimals.

For example, a **six-lesson package** with two completed lessons and one scheduled lesson has **four remaining**, of which **one is reserved** and **three are available to book**. Expiry and purchase status also determine whether those lessons can be used.

See the [database guide](backend/database/README.md) for the relationship diagram, integrity rules, SQL fixtures, and concurrency considerations.

## How it fits together

<p align="center">
  <img src="docs/images/readme-architecture.svg" alt="Architecture: the React and Vite browser app calls a Cloudflare Worker API, which authenticates requests and reads or writes Neon Postgres. The Worker optionally calls Gemini for read-only assistant operation selection." width="100%" />
</p>

| Layer | Technology | Responsibility |
| --- | --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8 | Public pages, sign-in, booking, and role-specific workspaces. |
| **Interface** | Tailwind CSS 4, Base UI / shadcn components, Figtree | Responsive controls and the school's visual identity. |
| **API** | Cloudflare Workers, Wrangler | Authentication, role checks, scoped queries, workspace actions, and assistant endpoints. |
| **Database** | Neon Postgres, `@neondatabase/serverless` | Persistent records, transactional booking operations, constraints, and reporting views. |
| **Installability** | `vite-plugin-pwa`, Workbox | Web app manifest, service worker, and cached frontend assets. |
| **Optional AI** | Gemini API | Selects an allowed read-only operation; the server controls access to the resulting records. |

The browser receives the API origin through `VITE_API_URL` at build time. Database credentials and Gemini configuration stay in the backend. The API enforces role permissions and restricts cross-origin browser access to `FRONTEND_ORIGIN`.

### Accounts and access

Students can register at `/register`. Admins provision staff access and can set or reset logins on existing student and staff records. Registration creates a new student profile; it does not claim an existing profile by matching a contact email.

Passwords use salted bcrypt hashes. Sign-in issues an eight-hour bearer session; only its digest is stored in the database, and the browser keeps the token in memory. **Refreshing the page requires signing in again.** Signing out revokes the session, and changing credentials invalidates earlier sessions. Login and registration attempts are rate limited.

The [login guide](docs/login.md) covers account setup, password requirements, session behavior, and verification.

## Run locally

Use **Node.js 24**, npm, and an empty development PostgreSQL database, such as a dedicated Neon database. Database setup requires permission to create the extensions used by the SQL scripts, including `btree_gist` and `pgcrypto`.

### 1. Install dependencies

```sh
git clone https://github.com/kentonbell/LAC-Driving-School-DBMS.git
cd LAC-Driving-School-DBMS
npm ci --prefix frontend
npm ci --prefix backend
```

### 2. Configure the two apps

```sh
cp frontend/.env.example frontend/.env.local
cp backend/.dev.vars.example backend/.dev.vars
```

Edit the files locally:

| File | Variable | Local value / purpose |
| --- | --- | --- |
| `frontend/.env.local` | `VITE_API_URL` | `http://localhost:8787` |
| `backend/.dev.vars` | `DATABASE_URL` | Your development database connection string. |
| `backend/.dev.vars` | `FRONTEND_ORIGIN` | `http://localhost:5173` |
| `backend/.dev.vars` | `ENABLE_DEMO_DATA` | `false`; set to `true` only for a dedicated demo database. |
| `backend/.dev.vars` | `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional. Remove the placeholder values unless configuring the assistants. |

Keep credentials in these ignored local files. The regular booking and workspace screens work without Gemini.

### 3. Initialize the database

Run these files **once, in order**, against the empty development database. You can paste each file into the Neon SQL Editor, or execute it with `psql -v ON_ERROR_STOP=1 -f <file>` after setting `DATABASE_URL` in your shell. The shell does not automatically load Wrangler's `.dev.vars`.

| Order | SQL file | Purpose |
| --- | --- | --- |
| 1 | [`schema.sql`](backend/database/schema.sql) | Core tables, constraints, indexes, and reporting views. |
| 2 | [`portal.sql`](backend/database/portal.sql) | Application roles and portal foundations. |
| 3 | [`workspace.sql`](backend/database/workspace.sql) | Booking workflows, group attendance, approvals, and payments. |
| 4 | [`catalog.sql`](backend/database/catalog.sql) | School services and package pricing. |
| 5 | [`login.sql`](backend/database/login.sql) | Email/password credentials, sessions, and attempt limits. |
| Optional | [`public-chat.sql`](backend/database/public-chat.sql) | Anonymous daily limits for the homepage assistant; requires `portal.sql`. |
| Optional | [`demo.sql`](backend/database/demo.sql) | Populate/empty functions for a dedicated fictional demo. |

These are initialization scripts, not a repeatable migration runner. For an existing database, apply only the missing migrations using the [database](backend/database/README.md) and [login](docs/login.md) guides.

### 4. Create the first administrator

```sh
cd backend
node scripts/setup-login.mjs
```

Enter `admin`, your chosen login email, and a password of at least 12 characters, up to 72 UTF-8 bytes. The script reads the database URL from `.dev.vars` and hides password input.

### 5. Start the API and frontend

From the repository root, run these in separate terminals:

```sh
# Terminal 1 — API at http://localhost:8787
npm run dev --prefix backend
```

```sh
# Terminal 2 — website at http://localhost:5173
npm run dev --prefix frontend
```

Open [localhost:5173](http://localhost:5173), then `/login`. The API exposes `/health` for a basic health check and `/api/catalog` to check the database-backed catalog.

## Try the school workflows

On a **dedicated demo database**, install `demo.sql`, set `ENABLE_DEMO_DATA=true`, and sign in as an administrator. Open **Demo Data → Populate database** to load fictional students, staff, packages, payments, requests, and bookings. The seeder includes 50 additional weekday bookings in November 2026; select that month to explore them.

| Try this role | Walk through |
| --- | --- |
| **Admin** | Populate the database, open student/staff records, provision separate logins, and review requests. |
| **Student** | Inspect a package balance, book an available future slot, request a change, and check the inbox. |
| **Driver / instructor** | Review the weekly schedule, request a day off, and record attendance and feedback after a session. |
| **Admin again** | Approve a group session or schedule request, record a payment, and inspect the reports. |

Use separate browser windows or profiles for different accounts. **Demo Data → Empty database** clears the fictional operational records while preserving administrator access. See the [full demo walkthrough](docs/demo.md).

### Prototype scope

The app records payments received elsewhere; it does not process payments or connect to Square. Reminders are in-app and downloadable calendar events, with no email, SMS, or push delivery. Email verification and emailed password recovery are not available; the school resets credentials. PWA installation and concurrent hosted booking behavior still need verification on the target devices and database. Client approval of business rules and production readiness remains outstanding.

## Development checks

Run from the repository root:

```sh
npm test --prefix frontend
npm run lint --prefix frontend
npm run build --prefix frontend
```

Run backend checks from `backend/`:

```sh
npx tsc --noEmit
npm test -- --run --config vitest.unit.config.mts
```

SQL checks are provided in [`tests.sql`](backend/database/tests.sql) for the original core fixtures and [`workspace-tests.sql`](backend/database/workspace-tests.sql) for the expanded demo workflows. Use disposable databases prepared according to the [database guide](backend/database/README.md). Unit tests do not replace PostgreSQL integration or hosted sign-in checks.

## Repository map

```text
LAC-Driving-School-DBMS/
├── frontend/
│   ├── src/              Public site, authentication, and live workspaces
│   ├── public/brand/     Client artwork, logo, and PWA icons
│   └── test/             Frontend workflow checks
├── backend/
│   ├── src/              Worker routes, authentication, and workspace logic
│   ├── database/         Schema, migrations, catalog, demo data, and SQL checks
│   ├── scripts/          Interactive login setup
│   └── test/             API and authentication tests
├── shared/               Shared email and password validation
├── docs/                 Setup, deployment, demo guides, and README visuals
└── .github/workflows/    Manual Cloudflare deployment workflow
```

## Documentation

| Guide | Read it for |
| --- | --- |
| [Database design](backend/database/README.md) | Tables, relationships, package accounting, SQL rules, and fixtures. |
| [Login setup](docs/login.md) | Administrator provisioning, registration, resets, and session behavior. |
| [Demo walkthrough](docs/demo.md) | Fictional data setup and a walkthrough across roles. |
| [Hosting setup](docs/hosting.md) | Cloudflare and Neon configuration, including alternative Pages instructions. Use the login guide for current email/password setup. |
| [Deployment follow-up](docs/deployment-next.md) | Frontend/API origin configuration and troubleshooting the existing deployment. |
| [Project progress](docs/progress.md) | Recorded deployment status and remaining verification work. |

The documented deployment uses the `lac` frontend Worker and a separate `lac-backend` API Worker. Set the frontend's `VITE_API_URL` during the build and the backend's `FRONTEND_ORIGIN` to the exact website origin. Deploy frontend and backend changes together when their API contract changes; database migrations are applied separately.

---

<p align="center">
  <strong>L.A.C. Driving School</strong><br />
  <sub>From the next lesson to the bigger picture.</sub><br />
  <sub>CMPT 339 · <a href="LICENSE">MIT License</a> · Copyright © 2026 Kenton Bell</sub>
</p>
