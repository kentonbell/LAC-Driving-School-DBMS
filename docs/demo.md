# Database demonstration

Use a dedicated demo database. Apply the migrations in [hosting setup](hosting.md), apply `backend/database/login.sql`, provision the first administrator with `node scripts/setup-login.mjs` from `backend`, and set the Worker's `ENABLE_DEMO_DATA=true`.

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
| 1 | [`schema.sql`](../backend/database/schema.sql) | Core tables, constraints, indexes, and reporting views. |
| 2 | [`portal.sql`](../backend/database/portal.sql) | Application roles and portal foundations. |
| 3 | [`workspace.sql`](../backend/database/workspace.sql) | Booking workflows, group attendance, approvals, and payments. |
| 4 | [`catalog.sql`](../backend/database/catalog.sql) | School services and package pricing. |
| 5 | [`login.sql`](../backend/database/login.sql) | Email/password credentials, sessions, and attempt limits. |
| Optional | [`public-chat.sql`](../backend/database/public-chat.sql) | Legacy quota table; no longer required by the assistant. |
| Optional | [`demo.sql`](../backend/database/demo.sql) | Populate/empty functions for a dedicated fictional demo. |

These are initialization scripts, not a repeatable migration runner. For an existing database, apply only the missing migrations using the [database](../backend/database/README.md) and [login](login.md) guides.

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

## Demo walkthrough

1. Sign in as admin and open **Demo Data → Populate database**. This creates fictional students, a driver, an instructor, bookable windows, package history, a payment, and a pending day-off request, and 50 extra weekday bookings in November 2026. The dates, services, and participants vary when you reseed.
2. In **Students** and **Staff**, open a record and use **Set / reset login** to assign a unique login email and password. Use separate browser windows for the different roles.
3. As Alex, review the six-lesson package, book an available lesson, and submit a late cancellation or reschedule request for the seeded lesson. Check **My Bookings**. As admin, review the request, then check the student's inbox.
4. Request a group session with Taylor. As admin, select Sam as an additional participant when approving. Verify both student schedules and Taylor's roster. After a session ends, record per-student attendance and feedback, and check what each student can see.
5. As Morgan, open **Weekly Schedule** and submit a day-off request. Approve it as admin and verify that Morgan no longer has slots that day.
6. As admin, record a payment and review the outstanding balance and reports. If Gemini is configured, try the student and instructor assistants with an explicit date or selected student.
7. Return to **Demo Data → Empty database**. Administrator access remains. Populate again to start fresh.

The app tracks payments received elsewhere. Reminders are in-app and downloadable calendar events. The prototype does not connect to Square or send email, SMS, or push notifications.

To refresh an existing hosted demo, run [`demo.sql`](../backend/database/demo.sql) in the Neon SQL Editor on the dedicated demo database. This updates the demo functions and keeps the existing records. When you are ready to replace the fictional records, use **Admin → Demo Data → Empty database**, then **Populate database**. Administrator access is preserved.
