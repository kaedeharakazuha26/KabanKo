<div align="center">

<img src="frontend/src/assets/barya-avatar.png" alt="Barya — the KabanKo mascot" width="150" />

# KabanKo

> **"Your kaban, your rules."**

[![Version](https://img.shields.io/badge/version-v1.14.0-1f6b36?style=flat-square)](CHANGELOG.md)
[![Java](https://img.shields.io/badge/Java-25%20LTS-0c2e22?style=flat-square&logo=openjdk&logoColor=white)](backend/pom.xml)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5.16-2ec7a0?style=flat-square&logo=springboot&logoColor=white)](backend/pom.xml)
[![React](https://img.shields.io/badge/React-19-0a0a0a?style=flat-square&logo=react&logoColor=d9f970)](frontend/package.json)
[![Live Demo](https://img.shields.io/badge/Live%20App-kabanko.vercel.app-d9f970?style=flat-square&labelColor=0c2e22)](https://kabanko.vercel.app)

KabanKo is a full-stack Filipino-inspired banking simulation built with **Java 25 + Spring Boot 3.5**, **React 19 + TypeScript + Tailwind CSS v4**, and **PostgreSQL 17 on Supabase** — combining serious fintech backend engineering (`BigDecimal`, `NUMERIC(19,2)`, pessimistic row locks, immutable double-entry ledger, stateless JWT revocation) with a frosted-glass light/dark UI, **QR Pay**, and *petsa de peligro* humor.

**[Live App](https://kabanko.vercel.app)** &middot; **[Admin Portal](https://kabanko.vercel.app/admin/login)** &middot; **[API Health](https://kabanko-api.onrender.com/api/health)** &middot; **[Changelog](CHANGELOG.md)**

</div>

> [!NOTE]
> **Cloud-Only Architecture:** KabanKo runs in production on **Vercel + Render + Supabase PostgreSQL** (`ap-southeast-1`, Singapore). **LAN mode is intentionally disabled** — Spring Boot serves the REST API only, and React is deployed as an independent SPA on Vercel.

---

## Screenshots

### Customer Portal & Login (Light Frosted Glass)

| Login Page (Live Production) | Customer Dashboard (`My QR` & `Scan QR`) |
| :---: | :---: |
| <img src="docs/screenshots/login.jpg" alt="KabanKo Login Page" width="100%" /> | <img src="docs/screenshots/dashboard.jpg" alt="KabanKo Customer Dashboard" width="100%" /> |

### KabanKo QR Pay (Receive & Scan to Send)

| My KabanKo QR (Per-User + Request Amount) | Scan KabanKo QR (Live Camera + Image Upload) |
| :---: | :---: |
| <img src="docs/screenshots/my-qr.jpg" alt="My KabanKo QR Modal" width="100%" /> | <img src="docs/screenshots/scan-qr.jpg" alt="Scan KabanKo QR Modal" width="100%" /> |

### Administrator Portal (Dark Frosted Glass) & Database

| Admin Overview (Bento KPIs & Volume Charts) | Inspect User Modal |
| :---: | :---: |
| <img src="docs/screenshots/admin-dashboard.jpg" alt="Admin Dashboard Overview" width="100%" /> | <img src="docs/screenshots/admin-users-modal.jpg" alt="Admin Inspect User Modal" width="100%" /> |

| Admin Settings & Change Password | Supabase Schema Visualizer (`kabanko-db`) |
| :---: | :---: |
| <img src="docs/screenshots/admin-settings.jpg" alt="Admin Settings Page" width="100%" /> | <img src="docs/screenshots/supabase-schema.jpg" alt="Supabase Schema Visualizer" width="100%" /> |

---

## Features at a Glance

### Customer Portal
- **Email or PH Mobile Authentication:** Sign up with full name, email address, required **Philippine mobile number** (`09XXXXXXXXX` / `+63` normalized automatically as your account number), password, and confirm password — assigns a random SVG avatar from 12 choices. Sign in with either your email or mobile number.
- **Dashboard Workspace:** Deep-forest balance hero with hide/show toggle, electric-lime sparkline, time-range pills (`1W` / `1M` / `3M` / `1Y` / `ALL`), interactive metallic **`KabanKoCardDeck`** (`Graphite` / `Evergreen` / `Pearl`), **Send Again** recent contacts, striped mint **Activity Dynamics** chart, and latest ledger activity.
- **QR Pay (Generate, Receive & Scan to Send):**
  - **My QR:** Per-user QR code with KabanKo center logo badge (`qrcode.react`), optional **request specific amount & note** toggle, **Copy Pay Link**, and branded **Download QR PNG** export.
  - **Scan QR:** Built-in scanner (`html5-qrcode`) supporting **Live Camera** and **Upload QR Image** fallback — decodes deep-link URLs (`/transfer?to=09XXXXXXXXX&amount=...&note=...`), verifies the real recipient on the backend, and jumps straight to the Amount / Confirm step.
- **Cash In & 2-Step Transfers:** Preset top-up chips (`₱100`, `₱500`, `₱1,000`, `₱5,000`) or custom amounts (`₱1.00`–`₱1,000,000.00`), two-step recipient verification, **Recent Contacts**, animated checkout stage (`TransactionFlowStage`), deadlock-safe atomic transfers, and unique `TXN-YYYYMMDD-XXXXXX` receipts.
- **Transaction History:** Filterable paginated ledger (`ALL`, `CASH_IN`, `INCOMING`, `OUTGOING`) including `REVERSAL` rows, counterparties, reference numbers, notes, Manila timestamps, and running `balanceAfter`.
- **Tabbed Settings (`/settings`):**
  1. **Account Settings:** Light/Dark frosted glass theme toggle, 12-avatar profile picture picker, account status summary, and change password (revokes older sessions).
  2. **Report Issue:** Preset issue categories with instant answers, custom `Other` option, and optional `TXN-...` reference attachment.
  3. **Security Activity Logs:** Personal login, logout, password-change, and account status events.

### Administrator Portal
- **Role-Gated Admin Login (`/admin/login`):** Dedicated admin gate rejecting customer accounts (*"Nice hustle, wrong vault door."*).
- **Bento Overview Dashboard (`/admin`):** System KPIs (total balance, active/disabled users, cash-in & transfer volumes, total transactions), stacked daily (`14d`) / monthly (`12m`) bar chart (`Asia/Manila`), and Volume Mix donut ring.
- **User Management (`/admin/users`):** Search/filter customers, toggle `ACTIVE` / `DISABLED` status with confirmation, and inspect profiles, recent transactions, and security logs inside a centered modal (**password hashes never exposed**).
- **Transactions & Atomic Reversals (`/admin/transactions`):** Filter platform-wide transactions and execute compensating double-entry **`REVERSAL`** entries on disputed transfers or cash-ins.
- **Problem Reports Inbox & Notification Bell (`/admin/reports`):** Live notification bell for new user sign-ups and submitted reports, status/admin note updates, and one-click reversal from linked tickets.
- **Admin Settings & Change Password (`/admin/settings`):** Appearance toggle, Admin Account summary, **Change Admin Password** (BCrypt-hashed, increments `tokenVersion`, refreshes active JWT), and admin security activity logs.

### Design & UX
- **Translucent Frosted Glass Branding:** Fixed vivid ambient glow orbs (`AmbientGlassBackdrop`) behind frosted sidebars, cards, popovers, and mobile pill docks in both **Light** and **Dark** modes, plus diagonal View Transitions theme wipe and smooth route/tab animations.
- **Viewport-Safe Modals:** All modals (`Inspect User`, `ConfirmModal`, `ReverseTransactionModal`, `MyQrModal`, `ScanQrModal`) render via `createPortal(..., document.body)` with backdrop blur.

---

## Architecture

```mermaid
flowchart LR
    User["Browser (Customer / Admin)"] --> Vercel["Vercel (React 19 + Vite SPA)<br/>kabanko.vercel.app"]
    Vercel -->|"HTTPS REST + Bearer JWT<br/>(VITE_API_BASE_URL)"| Render["Render (Spring Boot 3.5 API)<br/>Docker Java 25 · Singapore"]
    Render -->|"JDBC IPv4 Session Pooler :5432<br/>(SSL Required)"| Supabase["Supabase (PostgreSQL 17)<br/>Flyway V1 → V3"]
```

- **Production:** Frontend on **Vercel**, non-root Java `25` Alpine Docker API on **Render**, and **PostgreSQL 17** on **Supabase** (Singapore region).
- **Local Dev & Tests:** H2 in PostgreSQL compatibility mode (`jdbc:h2:mem:kabanko;MODE=PostgreSQL;...`) with realistic seeded demo accounts (`juan@kabanko.ph`, `maria@kabanko.ph`, `admin`).
- **Money Precision:** `BigDecimal` (scale 2) in Java and `NUMERIC(19,2)` in SQL — zero `float`/`double`.
- **Stateless Auth & Instant Revocation:** HS256 JWT (`Authorization: Bearer <token>`) checked against `user.status == ACTIVE` and `claim.ver == user.tokenVersion` on every request.

---

## Database Schema (Flyway `V1`–`V3`)

Migrations in [`backend/src/main/resources/db/migration/`](backend/src/main/resources/db/migration) run automatically on startup:

| Migration | Tables / Changes |
| --- | --- |
| [`V1__init_schema.sql`](backend/src/main/resources/db/migration/V1__init_schema.sql) | `users`, `bank_accounts`, `transactions`, `transaction_entries` (double-entry audit), `account_security_logs` |
| [`V2__add_user_avatar.sql`](backend/src/main/resources/db/migration/V2__add_user_avatar.sql) | Adds `avatar_id` (`VARCHAR(32)`, default `'sprout'`) to `users` |
| [`V3__reports_notifications_and_reversals.sql`](backend/src/main/resources/db/migration/V3__reports_notifications_and_reversals.sql) | Adds `reversed_transaction_id` unique self-FK on `transactions`, plus `problem_reports` and `admin_notifications` |

---

## REST API Summary

All errors share a consistent JSON envelope: `{ timestamp, status, error, message, wittyMessage, fieldErrors? }`.

### Public & Auth
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `{ "status": "UP", "app": "KabanKo", "version": "1.14.0" }` |
| `POST` | `/api/auth/register` | Public | Registers `CUSTOMER` + PH mobile account (`201 Created`) |
| `POST` | `/api/auth/login` | Public | Login via email, username, or PH mobile number → JWT + profile |
| `POST` | `/api/auth/logout` | Auth | Increments `tokenVersion` and records `LOGOUT` |
| `GET` | `/api/auth/me` | Auth | Current user profile and account summary |

### Customer (`/api/customer/**` — `ROLE_CUSTOMER`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/customer/dashboard` | Balance, totals, and recent 5 completed transactions |
| `GET` | `/api/customer/contacts/recent` | Recent transfer contacts for one-tap Send Again |
| `POST` | `/api/customer/cash-in` | `{ amount, note? }` → receipt & updated balance |
| `GET` | `/api/customer/accounts/lookup?accountNumber=...` | Verifies recipient account number & full name (also used after QR scan) |
| `POST` | `/api/customer/transfers` | `{ recipientAccountNumber, amount, note? }` → deadlock-safe atomic transfer |
| `GET` | `/api/customer/transactions?filter=&page=0&size=20` | Paginated history (`ALL`, `CASH_IN`, `INCOMING`, `OUTGOING`) |
| `PUT` | `/api/customer/security/password` | Changes password, revokes older JWTs, returns fresh JWT |
| `PUT` | `/api/customer/security/avatar` | Updates chosen SVG avatar ID |
| `GET` | `/api/customer/security/logs` | Personal security activity logs |
| `GET` / `POST` | `/api/customer/reports` | View own problem reports or submit a new issue with optional `TXN-...` ref |

### Admin (`/api/admin/**` — `ROLE_ADMIN`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/admin/dashboard` | System-wide KPIs |
| `GET` | `/api/admin/users?search=&status=&page=0&size=20` | Searchable paginated customer list |
| `GET` | `/api/admin/users/{userId}` | Customer detail, transactions & security logs |
| `PATCH` | `/api/admin/users/{userId}/status` | Activate / disable account (revokes JWTs on disable) |
| `GET` | `/api/admin/transactions?search=&type=&page=0&size=20` | Platform-wide transaction monitor |
| `POST` | `/api/admin/transactions/{referenceNumber}/reverse` | Atomic compensating double-entry reversal |
| `GET` | `/api/admin/reports?period=daily\|monthly` | Aggregated 14-day / 12-month volume buckets (`Asia/Manila`) |
| `GET` | `/api/admin/notifications` | Unread count & notification feed (`NEW_REPORT`, `NEW_USER`) |
| `PATCH` / `POST` | `/api/admin/notifications/{id}/read` & `/read-all` | Mark notification(s) as read |
| `GET` / `PATCH` | `/api/admin/reports-inbox` & `/{reportId}` | Manage submitted problem reports & open count (`/open-count`) |
| `PUT` | `/api/admin/security/password` | Changes admin password, revokes older admin JWTs, returns fresh JWT |
| `GET` | `/api/admin/security/logs` | Admin security activity logs |

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Java `25` LTS, Spring Boot `3.5.16` (Web, Data JPA, Security, Validation), Flyway (`V1`–`V3`), JJWT `0.12.6`, Maven Wrapper |
| **Database** | PostgreSQL `17` (Supabase Session Pooler in prod), H2 in PostgreSQL mode (dev/test) |
| **Frontend** | React `19`, TypeScript, Vite `8`, Tailwind CSS `v4`, React Router `7`, Axios, Lucide React |
| **QR Pay** | `qrcode.react` (per-user QR generation + PNG export), `html5-qrcode` (live camera & uploaded image scan) |
| **Testing** | JUnit 5 / Spring Boot Test (`69` backend tests), Vitest + Testing Library (`41` frontend tests) |
| **Deployment** | Docker (`eclipse-temurin:25-jre-alpine`), Render, Vercel, Supabase |

---

## Local Development

### Prerequisites
- **Java 25 LTS** (Maven Wrapper `mvnw` / `mvnw.cmd` is bundled)
- **Node.js** & **npm**

The default `dev` profile runs with in-memory H2 (PostgreSQL mode) and seeds **dev-only** accounts:
- **Customer 1:** `juan@kabanko.ph` / `09171001001` / `Juan@1234`
- **Customer 2:** `maria@kabanko.ph` / `09172002002` / `Maria@1234`
- **Admin:** `admin` / `Admin@1234` (`/admin/login`)

```powershell
# Windows PowerShell — Terminal 1 (Backend on :8080)
cd backend
.\mvnw.cmd spring-boot:run

# Windows PowerShell — Terminal 2 (Frontend on :5173)
cd frontend
npm.cmd install
npm.cmd run dev
```

```powershell
# Run tests & production builds
cd backend; .\mvnw.cmd test
cd frontend; npm.cmd test -- --run; npm.cmd run build
```

*(On macOS/Linux, use `./mvnw` and `npm`.)*

---

## Cloud Deployment (Supabase → Render → Vercel)

1. **Supabase:** Create a PostgreSQL project (`ap-southeast-1`) and copy the **IPv4 Session Pooler** JDBC URL (`port 5432`, `sslmode=require`) and username (`postgres.<project-ref>`). Flyway automatically applies `V1`–`V3` on startup.
2. **Render:** Deploy [`render.yaml`](render.yaml) (or Docker Web Service, `rootDir: backend`, `healthCheckPath: /api/health`) with `SPRING_PROFILES_ACTIVE=prod`, `DB_POOL_SIZE=5`, `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `JWT_SECRET` (≥ 32 bytes), `ALLOWED_ORIGINS`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`, and `APP_TIMEZONE=Asia/Manila`.
3. **Vercel:** Import the repo with **Root Directory** = `frontend` ([`frontend/vercel.json`](frontend/vercel.json) handles SPA rewrites) and set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`.
4. **Wake-Up Note:** Free-tier Supabase pauses after **7 days** of DB inactivity (restore from dashboard); Free-tier Render sleeps after **15 minutes** (~30–60s cold start on first request).

---

## Educational Disclaimer

KabanKo is a **banking simulation built strictly for educational and presentation purposes**.
- No real Philippine Pesos (`₱`), real bank accounts, SMS/email OTPs, or external payment networks are involved.
- Never commit `.env` files, database passwords, or JWT secrets to Git. Use [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example) as templates only.

<div align="center">

<sub>Built with Java 25, Spring Boot, React &amp; ☕ &middot; Version <strong>v1.14.0</strong> &middot; See <a href="CHANGELOG.md">CHANGELOG.md</a> for full release history.</sub>

</div>
