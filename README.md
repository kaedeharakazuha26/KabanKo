# KabanKo

> **"Your kaban, your rules."**

KabanKo is a full-stack banking simulation built with **Java Spring Boot 3** and **React** — all the discipline of a real banking ledger, minus the real heartbreak of checking your balance on *petsa de peligro*.

Because *"kaban"* means chest or vault in Filipino, KabanKo treats every simulated Philippine Peso (`₱`) with serious backend engineering (`BigDecimal`, PostgreSQL `NUMERIC(19,2)`, pessimistic row locks, immutable double-entry ledger, stateless JWT revocation) wrapped in a clean fintech interface with jokes that hit a little too close to home.

> [!NOTE]
> **Cloud-Only Architecture:** KabanKo is designed for cloud deployment on **Vercel + Render + Supabase PostgreSQL**. **LAN mode is intentionally disabled** — there are no local Wi-Fi sharing setups, no `0.0.0.0` LAN guides, and Spring Boot does not serve React static files.

---

## Features at a Glance

### Customer Portal
- **Instant Registration:** Sign up with your name, username, and password (min. 8 chars). KabanKo auto-generates a unique `KBK-XXXX-XXXX` account number with a `₱0.00` starting balance — *"Congratulations! You're officially broke with us."*
- **Dashboard:** View your live `₱` balance, account number, total cash-ins, total transferred out, total received, and your 5 most recent transactions.
- **Simulated Cash-In:** Preset quick chips (`₱100`, `₱500`, `₱1,000`, `₱5,000`) or any custom amount from `₱1.00` to `₱1,000,000.00`, with confirmation modal, unique `TXN-YYYYMMDD-XXXXXX` reference number, and immutable receipt.
- **2-Step Fund Transfer:**
  1. Look up the recipient by account number and confirm their full name before moving a single centavo.
  2. Enter amount and optional note, confirm, and execute atomically with deadlock-free row locking.
- **Transaction History:** Filter by `ALL`, `CASH_IN`, `INCOMING`, or `OUTGOING` with pagination, counterparties, reference numbers, timestamps, statuses, and running `balanceAfter`.
- **Account Security:** BCrypt-hashed passwords, password change (immediately revokes older sessions while keeping your current one logged in), and a personal security activity log.

### Administrator Portal
- **Dedicated Admin Login:** Separate `/admin/login` gate that rejects non-admin accounts (*"Nice hustle, wrong vault door."*), plus role-based routing from `/login`.
- **System KPIs:** Total users, active/disabled users, total system balance, total cash-in volume, total transfer volume, and total completed transactions.
- **User Management:** Search customers by username or account number, filter by `ALL` / `ACTIVE` / `DISABLED`, inspect account details (balance, transactions, security logs — **never** passwords or hashes), and activate/deactivate accounts.
- **Transaction Monitor:** Browse and search all platform-wide immutable transactions by reference number, username, or account number.
- **Activity Reports:** Daily (last 14 days) and monthly (last 12 months) transaction counts, cash-in volumes, and transfer volumes bucketed in `Asia/Manila` (`UTC+8`).

---

## Architecture

```mermaid
flowchart LR
    User["Browser (Customer / Admin)"] --> Vercel["Vercel (React 19 + Vite SPA)<br/>frontend/ + vercel.json"]
    Vercel -->|"HTTPS REST + Bearer JWT<br/>(VITE_API_BASE_URL)"| Render["Render (Spring Boot 3 API)<br/>Docker Java 25 + /api/health"]
    Render -->|"JDBC over IPv4 Pooler<br/>(SSL Required)"| Supabase["Supabase (PostgreSQL)<br/>Flyway V1 Schema"]
```

- **Local Dev & Tests:** Use H2 in PostgreSQL compatibility mode (`jdbc:h2:mem:kabanko;MODE=PostgreSQL;...`) so anyone can clone, test, and demo without cloud credentials.
- **Cloud Production:** Frontend runs on **Vercel**, API runs in a non-root Java 25 Alpine Docker container on **Render**, and persistence lives on **Supabase PostgreSQL**. LAN mode is disabled.
- **Money Precision:** Zero `float` or `double` anywhere. Every peso is `BigDecimal` (scale 2) in Java and `NUMERIC(19,2)` in SQL.
- **Cross-Origin Auth:** Stateless HS256 JWT (`Authorization: Bearer <token>`) avoids fragile cross-domain third-party cookies between `*.vercel.app` and `*.onrender.com`. Every authenticated request checks `user.status == ACTIVE` and `claim.ver == user.tokenVersion` for instant revocation on logout, password change, or admin deactivation.

---

## Java OOP Showcase

Core domain entities and money-movement DTOs intentionally skip Lombok so classic Java OOP principles are directly visible in source code for review and presentation:

| File | OOP Concept Demonstrated | Key Implementation Details |
| --- | --- | --- |
| [`User.java`](backend/src/main/java/com/kabanko/domain/entity/User.java) | Encapsulation, constructors, controlled mutators | All fields `private`; `protected User()` strictly for JPA hydration; explicit constructor validates non-blank input via private `requireText(...)`; `username` and `role` are immutable (`updatable = false`, no setters); `passwordHash` carries `@JsonIgnore` and is only rotated through `changePasswordHash(...)`; lifecycle methods `activate()`, `deactivate()`, and `incrementTokenVersion()`. |
| [`BankAccount.java`](backend/src/main/java/com/kabanko/domain/entity/BankAccount.java) | Encapsulation & **controlled balance mutation** | `private` fields (`id`, `user`, `accountNumber`, `balance`, `status`, `createdAt`, `updatedAt`); `accountNumber` is set only in the constructor (no setter); **there is no `setBalance(...)` method**. Balances change exclusively through `deposit(BigDecimal)` and `withdraw(BigDecimal)`, which call private `ensureActive()` and `validateAmount(BigDecimal)` (`₱1.00`–`₱1,000,000.00`, max 2 decimals). Overdrafts throw `InsufficientBalanceException`. |
| [`Transaction.java`](backend/src/main/java/com/kabanko/domain/entity/Transaction.java) | Immutability (append-only ledger record) | Annotated with Hibernate `@Immutable`, every column marked `updatable = false`, **zero public setters**, constructor initializes and validates positive amount (scale ≤ 2) and non-blank `referenceNumber`. `protected Transaction()` exists solely for JPA. |
| [`TransactionEntry.java`](backend/src/main/java/com/kabanko/domain/entity/TransactionEntry.java) | Immutability (double-entry audit line) | Annotated with Hibernate `@Immutable`, all columns `updatable = false`, **zero public setters**. Records `DEBIT` / `CREDIT`, `amount`, and `balanceAfter` snapshot per account (1 `CREDIT` for cash-in; 1 `DEBIT` + 1 `CREDIT` for transfer). |
| [`TransferRequest.java`](backend/src/main/java/com/kabanko/domain/dto/TransferRequest.java) | Immutable input DTO | `public final class` with `private final` fields (`recipientAccountNumber`, `amount`, `note`), `@JsonCreator` constructor, Bean Validation annotations, and getters only. |
| [`CashInRequest.java`](backend/src/main/java/com/kabanko/domain/dto/CashInRequest.java) | Immutable input DTO | `public final class` with `private final` fields (`amount`, `note`), `@JsonCreator` constructor, Bean Validation (`₱1.00`–`₱1,000,000.00`, max 2 decimals), and getters only. |
| [`TransactionReceipt.java`](backend/src/main/java/com/kabanko/domain/dto/TransactionReceipt.java) | Immutable output DTO | `public final class` with 10 `private final` fields (reference number, type, amount, `balanceAfter`, counterparty, note, status, `createdAt`, `wittyMessage`), all-args constructor, and getters only. |

**Concurrency Bonus:** In [`CustomerBankingService.java`](backend/src/main/java/com/kabanko/service/CustomerBankingService.java), transfers run inside `@Transactional` and acquire `PESSIMISTIC_WRITE` row locks in **ascending `BankAccount.id` order** to prevent negative balances, lost updates, and opposite-direction deadlocks.

---

## Database Schema

Managed by Flyway ([`V1__init_schema.sql`](backend/src/main/resources/db/migration/V1__init_schema.sql)). All timestamps use `TIMESTAMP WITH TIME ZONE` (`TIMESTAMPTZ`, stored as UTC instants), while `TXN-YYYYMMDD-XXXXXX` reference dates and admin report buckets use `APP_TIMEZONE` (`Asia/Manila`).

| Table | Key Columns & Constraints | Purpose |
| --- | --- | --- |
| `users` | `id` (PK), `username` (UNIQUE), `password_hash`, `first_name`, `last_name`, `role` (`CUSTOMER` / `ADMIN`), `status` (`ACTIVE` / `DISABLED`), `token_version` (INT DEFAULT 0), `created_at` (`TIMESTAMPTZ`), `updated_at` (`TIMESTAMPTZ`) | Credentials (BCrypt hash only), profile, role, status, and instant JWT revocation counter. |
| `bank_accounts` | `id` (PK), `user_id` (UNIQUE FK → `users.id`), `account_number` (UNIQUE, `KBK-XXXX-XXXX`), `balance` (`NUMERIC(19,2)` DEFAULT `0.00`, `CHECK (balance >= 0)`), `status` (`ACTIVE` / `DISABLED`), `created_at` (`TIMESTAMPTZ`), `updated_at` (`TIMESTAMPTZ`) | One bank account per customer; admins have no bank account. |
| `transactions` | `id` (PK), `reference_number` (UNIQUE, `TXN-YYYYMMDD-XXXXXX`), `type` (`CASH_IN` / `TRANSFER`), `source_account_id` (nullable FK), `destination_account_id` (FK), `amount` (`NUMERIC(19,2)`, `CHECK (amount > 0)`), `status` (`COMPLETED` / `FAILED`), `note` (VARCHAR 200), `created_at` (`TIMESTAMPTZ`) | Append-only financial transactions. Failed attempts are rejected with 4xx responses without polluting the ledger. |
| `transaction_entries` | `id` (PK), `transaction_id` (FK → `transactions.id`), `account_id` (FK → `bank_accounts.id`), `entry_type` (`DEBIT` / `CREDIT`), `amount` (`NUMERIC(19,2)`), `balance_after` (`NUMERIC(19,2)`), `created_at` (`TIMESTAMPTZ`) | Append-only per-account ledger rows guaranteeing an auditable balance trail. |
| `account_security_logs` | `id` (PK), `user_id` (nullable FK → `users.id`), `username_attempted`, `event_type` (`REGISTER`, `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `PASSWORD_CHANGED`, `ACCOUNT_ACTIVATED`, `ACCOUNT_DEACTIVATED`), `ip_address`, `details`, `created_at` (`TIMESTAMPTZ`) | Security audit trail surfaced in both Customer Security and Admin User Detail views. |

---

## REST API Summary

Error responses share a consistent JSON format:
`{ timestamp, status, error, message, wittyMessage, fieldErrors? }`

### Public & Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check returning `{ "status": "UP", "app": "KabanKo" }` |
| `POST` | `/api/auth/register` | Public | Registers a `CUSTOMER` + `KBK-XXXX-XXXX` account (`201 Created`) |
| `POST` | `/api/auth/login` | Public | Authenticates customer or admin and returns JWT + profile |
| `POST` | `/api/auth/logout` | Authenticated | Increments `tokenVersion` and logs `LOGOUT` |
| `GET` | `/api/auth/me` | Authenticated | Returns current user profile and customer account summary |

### Customer (`/api/customer/**` — requires `ROLE_CUSTOMER` & `ACTIVE`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/customer/dashboard` | Balance, totals (cash-in, transferred out, received), and latest 5 transactions |
| `POST` | `/api/customer/cash-in` | `{ amount, note? }` → immutable `TransactionReceipt` + updated balance |
| `GET` | `/api/customer/accounts/lookup?accountNumber=...` | Confirms recipient account number and full name |
| `POST` | `/api/customer/transfers` | `{ recipientAccountNumber, amount, note? }` → atomic transfer receipt |
| `GET` | `/api/customer/transactions?filter=ALL\|CASH_IN\|INCOMING\|OUTGOING&page=0&size=20` | Paginated transaction history with `balanceAfter` |
| `PUT` | `/api/customer/security/password` | `{ currentPassword, newPassword }` → rotates password, revokes old tokens, returns fresh JWT |
| `GET` | `/api/customer/security/logs` | Recent security activity events for the signed-in customer |

### Admin (`/api/admin/**` — requires `ROLE_ADMIN` & `ACTIVE`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/admin/dashboard` | System KPIs (`totalUsers`, `activeUsers`, `disabledUsers`, `totalSystemBalance`, `totalCashInVolume`, `totalTransferVolume`, `totalTransactions`) |
| `GET` | `/api/admin/users?search=&status=ALL\|ACTIVE\|DISABLED&page=0&size=20` | Searchable paginated customer list with balances and status |
| `GET` | `/api/admin/users/{userId}` | Customer account overview, recent transactions, and security logs |
| `PATCH` | `/api/admin/users/{userId}/status` | `{ status: "ACTIVE" \| "DISABLED" }` → syncs user + bank account status and revokes sessions when disabled |
| `GET` | `/api/admin/transactions?search=&type=ALL\|CASH_IN\|TRANSFER&page=0&size=20` | Platform-wide immutable transaction monitor |
| `GET` | `/api/admin/reports?period=daily\|monthly` | Aggregated activity buckets (14 days for `daily`, 12 months for `monthly`, `Asia/Manila`) |

---

## Frontend Routes

| Route | Access | View |
| --- | --- | --- |
| `/login` | Public | Customer login (also routes `ADMIN` logins to `/admin`) |
| `/register` | Public | Customer registration with generated account number display |
| `/admin/login` | Public | Dedicated Admin Portal login |
| `/dashboard` | Customer | Balance summary, quick actions, totals, recent activity |
| `/cash-in` | Customer | Preset chips + custom cash-in, confirm modal, receipt |
| `/transfer` | Customer | 2-step lookup → confirm → transfer receipt |
| `/transactions` | Customer | Filter tabs (`ALL`, `CASH_IN`, `INCOMING`, `OUTGOING`) + pagination |
| `/security` | Customer | Password change, account status badge, security log table |
| `/admin` | Admin | KPI overview + daily/monthly activity chart & table |
| `/admin/users` | Admin | Search/filter customers, inspect details, activate/deactivate |
| `/admin/transactions` | Admin | System-wide transaction monitor with search & type filter |

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Java 25 LTS, Spring Boot `3.5.16` (Web, Data JPA, Security, Validation), Flyway, JJWT `0.12.6`, Maven Wrapper (`mvnw` / `mvnw.cmd`) |
| **Database** | PostgreSQL (Supabase in prod), H2 in PostgreSQL compatibility mode (dev/test) |
| **Frontend** | React `19.3.1`, TypeScript `7.1.2`, Vite `8.4.5`, Tailwind CSS `4.3.5`, React Router `7.18.8`, Axios `1.22.0`, Lucide React `1.94.0` |
| **Testing** | JUnit 5 / Spring Boot Test (backend), Vitest `5.1.2` + Testing Library (frontend) |
| **Deployment** | Docker (`eclipse-temurin:25-jdk-alpine` → `25-jre-alpine`), Render, Vercel, Supabase |

---

## Local Development

### Prerequisites
- **Java 25 LTS** (no global Maven required — the Maven Wrapper is bundled)
- **Node.js** & **npm**

The default `dev` profile runs against an in-memory H2 database (PostgreSQL mode) and seeds this **dev-only** administrator account on startup:
- **Username:** `admin`
- **Password:** `Admin@1234`
- **API URL:** `http://localhost:8080/api`
- **Frontend URL:** `http://localhost:5173`
- **Database:** In-memory H2 in PostgreSQL mode (H2 web console is intentionally blocked by Spring Security)

### Windows (PowerShell)

Use `.\mvnw.cmd` and `npm.cmd` so PowerShell's `.ps1` execution policy does not get in your way.

```powershell
# Terminal 1 — Start backend API (port 8080)
cd backend
.\mvnw.cmd spring-boot:run

# Terminal 2 — Start frontend dev server (port 5173)
cd frontend
npm.cmd install
npm.cmd run dev
```

Run tests and production builds:

```powershell
# Backend tests + executable JAR
cd backend
.\mvnw.cmd clean verify

# Frontend tests + production bundle
cd frontend
npm.cmd test -- --run
npm.cmd run build
```

### macOS / Linux

```bash
# Terminal 1 — Start backend API (port 8080)
cd backend
./mvnw spring-boot:run

# Terminal 2 — Start frontend dev server (port 5173)
cd frontend
npm install
npm run dev
```

Run tests and production builds:

```bash
cd backend && ./mvnw clean verify
cd frontend && npm test -- --run && npm run build
```

> [!TIP]
> The frontend defaults to `http://localhost:8080/api` when `VITE_API_BASE_URL` is unset, so you don't need a `.env` file just to run locally.

---

## Cloud Deployment Guide (Supabase → Render → Vercel)

No LAN sharing, no `0.0.0.0` hacks, no serving React from Spring Boot. Deploy in this exact order so every URL wires together cleanly:

### 1. Supabase (PostgreSQL Database)
1. Create a new project in [Supabase](https://supabase.com/) and choose a region close to your Render service (e.g., Singapore).
2. Save the database password you set during creation.
3. **Do not create tables manually** — Flyway automatically runs `V1__init_schema.sql` on the backend's first boot.
4. Click **Connect** → copy the **IPv4-compatible Session Pooler** connection details (avoid the direct IPv6-only host on Render):
   - **JDBC URL (`SPRING_DATASOURCE_URL`):**
     ```text
     jdbc:postgresql://aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
     ```
   - **Username (`SPRING_DATASOURCE_USERNAME`):** `postgres.<your-project-ref>`
   - **Password (`SPRING_DATASOURCE_PASSWORD`):** your Supabase DB password
   - *Using Transaction Pooler (port `6543`) instead?* Append `&prepareThreshold=0` to the JDBC URL.

### 2. Render (Spring Boot Docker API)
Reference template: [`render.yaml`](render.yaml) | Example env vars: [`backend/.env.example`](backend/.env.example)

1. Push your repository to GitHub.
2. In [Render](https://render.com/), create a **Blueprint** from your repo (reads `render.yaml` automatically) or manually create a **Web Service** with:
   - **Runtime:** `Docker`
   - **Root Directory:** `backend`
   - **Health Check Path:** `/api/health`
3. Configure these **exact 10 environment variables**:

   | Variable | Value |
   | --- | --- |
   | `SPRING_DATASOURCE_URL` | Your Supabase IPv4 Session Pooler JDBC URL |
   | `SPRING_DATASOURCE_USERNAME` | `postgres.<your-project-ref>` |
   | `SPRING_DATASOURCE_PASSWORD` | Your Supabase DB password |
   | `JWT_SECRET` | Random secret, **minimum 32 bytes** (e.g., `openssl rand -base64 48`) |
   | `ALLOWED_ORIGINS` | Temporary placeholder until Step 3 (e.g., `https://kabanko.vercel.app`) |
   | `ADMIN_USERNAME` | Initial admin username (e.g., `admin`) |
   | `ADMIN_PASSWORD` | Strong production admin password (not `Admin@1234`!) |
   | `ADMIN_FIRST_NAME` | e.g., `KabanKo` |
   | `ADMIN_LAST_NAME` | e.g., `Admin` |
   | `APP_TIMEZONE` | `Asia/Manila` |

4. Deploy and wait for `GET https://<your-render-service>.onrender.com/api/health` to return `{"status":"UP","app":"KabanKo"}`.

> [!WARNING]
> **Render Free-Tier Cold Starts:** Render's free web services sleep after inactivity. The very first request after waking up can take **30–60 seconds** (especially if Flyway checks migrations and Supabase warms up). Hit `/api/health` a minute before your live demo so the vault is wide awake!

### 3. Vercel (React + Vite Frontend)
Config: [`frontend/vercel.json`](frontend/vercel.json) (handles SPA route refreshes) | Example env var: [`frontend/.env.example`](frontend/.env.example)

1. Import the same GitHub repository into [Vercel](https://vercel.com/).
2. Set **Root Directory** to `frontend` (Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`).
3. Add the environment variable:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api` *(include the trailing `/api`!)*
4. Click **Deploy** and copy the exact URL Vercel assigns (e.g., `https://kabanko.vercel.app`).

### 4. Final Wiring: Update `ALLOWED_ORIGINS` on Render
1. Go back to your Render service → **Environment**.
2. Update `ALLOWED_ORIGINS` to your exact assigned Vercel URL with **no trailing slash** (comma-separate multiple origins if you also want preview/custom domains, e.g., `https://kabanko.vercel.app,https://custom.domain.com`).
3. Save and let Render redeploy/restart so CORS accepts requests from Vercel.

---

## Funny UI Messages

Humor never hides financial facts — every receipt, confirmation modal, and error still displays the exact `₱` amount, account number, recipient name, reference number, and plain-English reason right alongside KabanKo's commentary.

| Moment | Message in the App |
| --- | --- |
| App tagline | `"Your kaban, your rules."` |
| Registration success | `"Congratulations! You're officially broke with us."` |
| Login success | `"Welcome back, millionaire!"` |
| Wrong password | `"Nice try. That's not your password."` |
| Customer knocking on `/admin/login` | `"Nice hustle, wrong vault door."` |
| Admin login success | `"Vault control center unlocked. Watch those zeros."` |
| Cash-in success | `"Money has entered the building!"` |
| Transfer success | `"Money successfully escaped your account."` |
| Insufficient balance | `"Your dreams are bigger than your balance."` |
| Invalid amount (`< ₱1`, `> ₱1M`, etc.) | `"Even imaginary money has limits."` |
| Empty transaction list | `"Nothing happened. You're financially inactive."` |
| Disabled account | `"Account on timeout. Contact an admin to unfreeze your kaban."` |
| Missing resource / 404 | `"We looked everywhere in the vault. Nothing there."` |
| Duplicate username | `"Someone beat you to it. Pick another one."` |
| Logout | `"Leaving already? Your money will miss you."` |
| Session expired | `"We locked the vault while you were away."` |

---

## Repository Layout

```text
KaBanko/
├── backend/                  # Spring Boot 3 API (Java 25, Maven Wrapper, Dockerfile)
│   ├── src/main/java/com/kabanko/
│   │   ├── config/           # Timezone config
│   │   ├── controller/       # REST controllers (Health, Auth, Customer, Admin)
│   │   ├── domain/           # Pure Java OOP entities, enums & immutable DTOs
│   │   ├── dto/              # API request/response records & DTOs
│   │   ├── exception/        # Domain exceptions & GlobalExceptionHandler
│   │   ├── repository/       # Spring Data JPA repositories & locking queries
│   │   ├── security/         # Spring Security, HS256 JWT filter & revocation
│   │   └── service/          # Auth, banking, admin, reference generators, bootstrap
│   ├── src/main/resources/   # application*.yml & Flyway V1__init_schema.sql
│   ├── Dockerfile            # Multi-stage Alpine Java 25 non-root build
│   ├── .dockerignore
│   └── .env.example
├── frontend/                 # React 19 + TypeScript + Vite + Tailwind CSS 4
│   ├── src/
│   │   ├── assets/           # Barya mascot illustrations (barya-wave & barya-avatar)
│   │   ├── components/       # Layouts, BaryaMascot, AuthShell, ProtectedRoute, modals, Logo
│   │   ├── context/          # AuthContext & ToastContext
│   │   ├── lib/              # Axios API client, copy constants, ₱ formatters, version
│   │   ├── pages/            # Auth, Customer portal & Admin portal pages
│   │   └── __tests__/        # Vitest integration tests
│   ├── vercel.json           # SPA rewrite rules for React Router
│   └── .env.example
├── docs/superpowers/specs/   # Design specification
├── CHANGELOG.md              # Semantic version history (v1.0.0 -> v1.1.0+)
├── render.yaml               # Render Docker web service blueprint
├── .gitattributes            # Enforces LF line endings for backend/mvnw
├── .gitignore
└── README.md
```

---

## Versioning & Changelog

KabanKo uses **Semantic Versioning** (`MAJOR.MINOR.PATCH`), tracked in [CHANGELOG.md](CHANGELOG.md), displayed in the UI (`v1.1.0`), and returned by `GET /api/health` (`{ "status": "UP", "app": "KabanKo", "version": "1.1.0" }`).

When adding or editing features, bump the version together in:
1. `frontend/package.json` (`"version"`)
2. `backend/pom.xml` (`<version>`)
3. `backend/src/main/resources/application.yml` (`kabanko.version`)
4. `CHANGELOG.md` + Git release tag (`vX.Y.Z`)

---

## Educational Disclaimer

KabanKo is a **banking simulation built strictly for educational and presentation purposes**.
- No real Philippine Pesos (`₱`), payment gateways, SMS/email OTPs, KYC checks, or external banks are involved.
- Cash-in creates imaginary balance for testing transfers and auditing — please do not try to withdraw it at an ATM or pay your Meralco bill with a `TXN-` reference number.
- Never commit `.env` files, database passwords, or JWT secrets to Git. Use `backend/.env.example` and `frontend/.env.example` as templates only.
