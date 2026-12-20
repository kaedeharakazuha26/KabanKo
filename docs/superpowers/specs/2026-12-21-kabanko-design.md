# KabanKo Design Document

**Date:** 2026-12-21  
**Project:** KabanKo — *"Your kaban, your rules."*  
**Repository:** `https://github.com/kaedeharakazuha26/KabanKo.git`  
**Deployment Target:** Render (Spring Boot Backend) + Vercel (React Frontend) + Supabase (PostgreSQL)

---

## 1. Intent & Why

KabanKo is a full-stack banking simulation web application built with **Java Spring Boot** and **React**. It combines the reliability and structure of a real banking system with a lighthearted, Filipino-inspired humorous personality in its UI copy and documentation.

The primary goal is to deliver a complete, deployment-ready project pushed to GitHub (`origin/main`) that:
1. Implements end-to-end customer banking and administrator monitoring workflows.
2. Clearly demonstrates core Java Object-Oriented Programming (OOP) principles—encapsulation, private attributes, constructors, getters/setters, controlled balance mutation, and immutable objects—directly in the backend domain model.
3. Ships fully verified locally (tests, production builds, and Docker image build where available) with ready-to-deploy configs and step-by-step setup instructions for **Render + Vercel + Supabase** (the user will provision and deploy on those platforms; **all LAN/local-network features are removed**), tracking every feature via Git feature branches and per-change commits.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Customer Banking Module:**
  - Account registration (first name, last name, username, password) with auto-generated unique account number, `₱0.00` starting balance, and creation timestamp.
  - Authentication (login, logout, role verification, disabled-account blocking, clear error handling).
  - Dashboard displaying available balance, account number, recent transactions, total cash-ins, and total transferred out.
  - Instant simulated Cash-In with confirmation, unique reference number, balance update, and audit record.
  - Fund Transfer with recipient account lookup and recipient name confirmation, balance validation, atomic transfer, and audit records for both accounts.
  - Transaction History covering cash-ins, incoming transfers, and outgoing transfers with date/time, reference number, amount, counterparty/note, and status.
  - Account Security: change password, BCrypt password hashing, unauthorized access prevention, disabled-account blocking, and personal security activity log.
- **Administrator Module:**
  - Separate administrator access (`/admin/login`, plus role-based routing from `/login`) and dedicated Admin Dashboard.
  - System KPIs: total users, active/disabled users, total deposits (cash-ins), total transfer volume, total system balance.
  - User management: list all customers with account numbers, balances, and account statuses; search by username or account number; inspect a customer's details and transaction history; activate or deactivate customer accounts.
  - Transaction monitoring: inspect all platform transactions with filtering/search.
  - Transaction reports: daily and monthly transaction activity summaries.
- **OOP Showcase (Java):**
  - Clear, idiomatic Java OOP across domain entities and DTOs: `private` fields, constructors, controlled getters/setters, protected balance mutations (`deposit`/`withdraw` with private validation, no public `setBalance`), and immutable transaction/request objects.
- **Personality & Documentation:**
  - Crisp modern banking UI paired with witty KabanKo messages (toasts, empty states, witty headers) and a humorous, presentation-ready `README.md`.
- **Git & Deployment Discipline:**
  - Feature branch per feature, atomic commits for every change, pushed to `origin/main`.
  - Zero-friction deployment configs for Render (`Dockerfile`, `render.yaml`), Vercel (`vercel.json`), and Supabase PostgreSQL.

### Non-Goals
- **No LAN features:** No local Wi-Fi/LAN IP configuration, no `0.0.0.0` LAN documentation, and no serving React static files out of Spring Boot for local network sharing.
- **No real money or regulated banking infrastructure:** No real payment gateways, KYC, SMS/email OTP, or external bank transfers.
- **No multi-currency:** Philippine Peso (`PHP` / `₱`) only.
- **No Gradle build:** Maven (with Maven Wrapper `mvnw`) is the sole Java build tool.
- **No live cloud account provisioning by the agent:** The user will deploy to Render, Vercel, and Supabase themselves using the generated `Dockerfile`, `render.yaml`, `vercel.json`, and deployment guide; delivery ends at fully tested, verified code and deployment configs pushed to `origin/main` on GitHub.
- **No presentation slide deck right now:** The user will handle their presentation separately after the build.

### Anti-Goals (Failure Conditions)
- **No floating-point money:** Never use `double` or `float` for balances or amounts. Always use `BigDecimal` in Java and `NUMERIC(19, 2)` in PostgreSQL.
- **No raw password exposure:** Neither admins nor any API endpoint may ever return raw passwords or password hashes.
- **No race-condition balance corruption:** Concurrent transfers must never produce negative balances, lost updates, or deadlocks.
- **No mutable financial ledger:** Historical transactions and ledger entries must never be updated or deleted once recorded.
- **No broken cross-domain auth:** Auth and CORS must work reliably across separate `*.vercel.app` and `*.onrender.com` origins without third-party cookie failures.
- **Humor never hides financial clarity:** Confirmation screens, amounts, recipient names, reference numbers, and error causes must always be unambiguous even when accompanied by a funny tagline.

---

## 3. Approaches Considered

### Dropped: Turso (libSQL / SQLite)
Turso is edge SQLite over HTTP. Spring Data JPA has no official first-class Turso driver, and community SQLite Hibernate dialects struggle with `NUMERIC`/`BigDecimal` precision and pessimistic row locking (`SELECT ... FOR UPDATE`), which are critical for banking transfers. Dropped.

### Approach A: Spring Boot (Maven) + Supabase PostgreSQL + React/Vite on Render & Vercel *(Selected by User)*
- **Architecture:** Single monorepo (`backend/` + `frontend/`). Backend runs on Render as a Java 21 Docker web service; frontend runs on Vercel; production database runs on Supabase PostgreSQL via Supabase's IPv4 connection pooler; local dev and automated tests run on H2 in PostgreSQL compatibility mode.
- **Auth:** Stateless JWT bearer tokens (`Authorization: Bearer <token>`) with `tokenVersion` revocation on `User`.
- **Trade-offs:** Adds one extra free dashboard (Supabase), but Supabase's free PostgreSQL database does not auto-expire after 30 days like Render's free tier and provides a visual Table Editor for inspecting live tables.

### Approach B: Spring Boot (Maven) + Render Managed PostgreSQL + React/Vite on Render & Vercel
- **Architecture:** Same monorepo, Spring Boot + JWT, and React/Vite frontend, but using Render's built-in PostgreSQL in a single `render.yaml`.
- **Trade-offs:** Fewer accounts to manage, but Render's free PostgreSQL tier expires and deletes the database after 30 days unless upgraded to a paid tier.

**Why Approach A:** Selected by the user for durable free-tier PostgreSQL persistence, full Spring Data JPA + row-locking compatibility, and convenient table inspection on Supabase.

---

## 4. Constraints & Environment

- **Local Machine:** Windows, Java 21 LTS (Temurin), Node v26.14.0 (`npm.cmd` usable in PowerShell when `.ps1` execution policy restricts `npm.ps1`), Git 2.56. Maven is not pre-installed globally, so the backend will bundle the **Maven Wrapper (`mvnw` / `mvnw.cmd`)** (and optionally install Maven locally during setup).
- **Render Hosting:** Backend builds via multi-stage `Dockerfile` (Java 21) and binds to `${PORT:8080}`.
- **Vercel Hosting:** Frontend lives in `frontend/` (Vercel Root Directory = `frontend`), uses `VITE_API_BASE_URL` for the Render API URL, and includes `vercel.json` SPA rewrites so React Router paths work on direct refresh.
- **Supabase PostgreSQL:** Backend connects via JDBC URL (`SPRING_DATASOURCE_URL`), username (`SPRING_DATASOURCE_USERNAME`), and password (`SPRING_DATASOURCE_PASSWORD`) targeting Supabase's IPv4-compatible Session/Transaction Pooler (`sslmode=require`).

---

## 5. System Architecture & Key Decisions

*Decisions made by the user are labeled **(User decision)**. Design calls made by the assistant for user review are labeled **(Proposed call)**.*

### 5.1 Repository & Git Workflow *(User decision)*
Monorepo hosted at `https://github.com/kaedeharakazuha26/KabanKo.git`:
```text
KaBanko/
├── backend/                  # Spring Boot 3 (Java 21, Maven + mvnw)
├── frontend/                 # React + TypeScript + Vite
├── docs/superpowers/specs/   # Design documents
├── render.yaml               # Render web service blueprint
└── README.md                 # Presentation-ready humorous documentation
```

Feature branching strategy *(User decision: branch per feature, commit per change)*:
1. `main` — design doc + initial repository setup.
2. `feat/backend-core-oop-db` — Spring Boot scaffold, Maven wrapper, Flyway migrations, OOP domain entities, enums, repositories.
3. `feat/auth-security` — Spring Security, JWT service, registration, login/logout, password change, security logs, seeded admin.
4. `feat/customer-banking` — Customer dashboard, instant cash-in, recipient lookup, atomic fund transfer, transaction history.
5. `feat/admin-module` — Admin dashboard KPIs, user search/inspection, account activate/deactivate, transaction monitor, daily/monthly reports.
6. `feat/frontend-foundation-auth` — Vite + React + TypeScript + Tailwind setup, API client, auth context, customer/admin login & registration pages.
7. `feat/frontend-customer-portal` — Customer dashboard, cash-in, 2-step transfer, transaction history, security page.
8. `feat/frontend-admin-portal` — Admin dashboard, user management, transaction monitor, daily/monthly reports UI.
9. `feat/deploy-docs` — Render `Dockerfile` & `render.yaml`, Vercel `vercel.json`, funny presentation-ready `README.md` & deployment guide.

Each branch is developed with atomic commits per logical change, verified with tests/builds, merged into `main`, and pushed to `origin`.

### 5.2 Java OOP Domain Design *(User decision + Proposed call for specifics)*

To make the OOP principles immediately readable and verifiable in Java code:

- **Encapsulation & Controlled Mutation (`BankAccount`):**
  - `private` fields: `id`, `user`, `accountNumber`, `balance`, `status`, `createdAt`, `updatedAt`.
  - `accountNumber` is set only in the constructor (no public setter).
  - `balance` has **no public setter**. Balance changes happen exclusively through domain methods `deposit(BigDecimal amount)` and `withdraw(BigDecimal amount)`, both invoking a private `validateAmount(BigDecimal amount)` and checking that `status == AccountStatus.ACTIVE`.
  - `withdraw` checks `balance.compareTo(amount) < 0` and throws a domain exception (`InsufficientBalanceException`).
- **Encapsulation with Getters/Setters & Constructors (`User`):**
  - `private` fields: `id`, `username`, `passwordHash`, `firstName`, `lastName`, `role`, `status`, `tokenVersion`, `createdAt`, `updatedAt`.
  - Explicit constructors, getters (`getUsername()`, `getFullName()`, etc.), and controlled setters/mutators (`setFirstName`, `setLastName`, `changePasswordHash`, `activate`, `deactivate`, `incrementTokenVersion`).
  - `passwordHash` is never mapped to any response DTO.
- **Immutability (`Transaction`, `TransactionEntry`, Request/Receipt DTOs):**
  - `Transaction` and `TransactionEntry` are annotated with Hibernate `@Immutable`, expose **no public setters**, and initialize all fields via constructor only (keeping a `protected` no-arg constructor strictly for JPA hydration).
  - Request and receipt objects (`TransferRequest`, `CashInRequest`, `TransactionReceipt`) are `public final class` immutable objects with `private final` fields, all-args constructors, and getters only (explicitly demonstrating classic Java immutability rather than hiding it behind Lombok magic).
  - *(Proposed call: Avoid Lombok on core OOP domain classes `User`, `BankAccount`, `Transaction`, `TransactionEntry`, and `TransferRequest` so explicit private fields, constructors, getters, setters, and immutability are directly visible in source code for inspection.)*

### 5.3 Database Schema *(Proposed call)*

Managed via **Flyway** (`V1__init_schema.sql`), compatible with PostgreSQL (Supabase) and H2 PostgreSQL-compatibility mode (local/test):

| Table | Columns | Purpose & Integrity Rules |
| --- | --- | --- |
| `users` | `id` (BIGSERIAL PK), `username` (UNIQUE, NOT NULL), `password_hash` (NOT NULL), `first_name` (NOT NULL), `last_name` (NOT NULL), `role` (`CUSTOMER` / `ADMIN`), `status` (`ACTIVE` / `DISABLED`), `token_version` (INT DEFAULT 0), `created_at` (`TIMESTAMPTZ`), `updated_at` (`TIMESTAMPTZ`) | Stores credentials (BCrypt hash only), profile, role, account status, and token revocation counter. |
| `bank_accounts` | `id` (BIGSERIAL PK), `user_id` (UNIQUE FK -> `users.id`), `account_number` (UNIQUE, NOT NULL), `balance` (`NUMERIC(19,2)` NOT NULL DEFAULT 0.00, CHECK >= 0), `status` (`ACTIVE` / `DISABLED`), `created_at` (`TIMESTAMPTZ`), `updated_at` (`TIMESTAMPTZ`) | One bank account per `CUSTOMER` user. Account number format: `KBK-XXXX-XXXX`. |
| `transactions` | `id` (BIGSERIAL PK), `reference_number` (UNIQUE, NOT NULL), `type` (`CASH_IN` / `TRANSFER`), `source_account_id` (nullable FK -> `bank_accounts.id`), `destination_account_id` (FK -> `bank_accounts.id`), `amount` (`NUMERIC(19,2)` NOT NULL, CHECK > 0), `status` (`COMPLETED` / `FAILED`), `note` (VARCHAR 200), `created_at` (`TIMESTAMPTZ`) | Append-only immutable financial transaction record. Only completed money movements are persisted (failed attempts are rejected with 4xx responses without polluting the ledger). Reference format: `TXN-YYYYMMDD-XXXXXX` (`Asia/Manila`). |
| `transaction_entries` | `id` (BIGSERIAL PK), `transaction_id` (FK -> `transactions.id`), `account_id` (FK -> `bank_accounts.id`), `entry_type` (`DEBIT` / `CREDIT`), `amount` (`NUMERIC(19,2)` NOT NULL), `balance_after` (`NUMERIC(19,2)` NOT NULL), `created_at` (`TIMESTAMPTZ`) | Append-only immutable per-account ledger entries (1 `CREDIT` for cash-in; 1 `DEBIT` + 1 `CREDIT` for transfer). Every persisted transaction has matching entries so `balance_after` is always present. |
| `account_security_logs` | `id` (BIGSERIAL PK), `user_id` (nullable FK -> `users.id`), `username_attempted` (NOT NULL), `event_type` (`REGISTER`, `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `PASSWORD_CHANGED`, `ACCOUNT_ACTIVATED`, `ACCOUNT_DEACTIVATED`), `ip_address`, `details`, `created_at` (`TIMESTAMPTZ`) | Security audit trail for both customer security view and admin inspection. |

### 5.4 Authentication, Security & Admin Bootstrap *(Proposed call)*

- **Stateless JWT (HS256):** Issued on login/register (`Authorization: Bearer <token>`), containing `sub` (username), `uid` (userId), `role`, `ver` (`tokenVersion`), and 24-hour expiry. Signed with `JWT_SECRET` env var.
- **Immediate Revocation:** On every authenticated request, the JWT filter loads the user and verifies both `user.status == ACTIVE` and `claim.ver == user.tokenVersion`. Calling `POST /api/auth/logout`, changing password, or an admin deactivating the user increments `tokenVersion`, immediately invalidating all previously issued tokens without needing sticky sessions.
- **Password Policy & Hashing:** Minimum 8 characters; BCrypt (`BCryptPasswordEncoder`).
- **Admin Seeding:** On startup, an `AdminBootstrapRunner` checks if `ADMIN_USERNAME` exists; if not, creates an `ADMIN` user (with no `BankAccount`) using `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`. Local `dev` profile provides safe dev defaults (`admin` / `Admin@1234`); `prod` requires explicit environment variables. Public `/api/auth/register` always creates `CUSTOMER` accounts only.
- **CORS:** Explicit `ALLOWED_ORIGINS` env var (comma-separated, e.g., `http://localhost:5173,https://kabanko.vercel.app`) allowing `GET, POST, PUT, PATCH, DELETE, OPTIONS` and `Authorization, Content-Type` headers.

### 5.5 Financial Integrity & Business Rules *(Proposed call)*

- **Currency, Timezone & Limits:** PHP (`₱`), 2 decimal places (`BigDecimal` scale 2). Minimum transaction amount: `₱1.00`. Maximum single simulated cash-in or transfer: `₱1,000,000.00`. All timestamps are stored as `TIMESTAMPTZ` (UTC instants in PostgreSQL), while `TXN-YYYYMMDD-XXXXXX` reference dates and Admin daily/monthly report buckets use **`Asia/Manila` (`UTC+8`)** (configurable via `APP_TIMEZONE`). *(Proposed call)*
- **Failed Attempts Policy:** Invalid amounts, insufficient balance, self-transfers, missing recipients, and disabled-account attempts are rejected with clear 4xx error responses and witty KabanKo microcopy without writing rows to `transactions` or `transaction_entries`. All dashboard KPIs and admin reports still explicitly filter `status = 'COMPLETED'`. *(Proposed call)*
- **Cash-In:** Instant simulated deposit for active customers. Locks the customer's `BankAccount` (`PESSIMISTIC_WRITE`), calls `account.deposit(amount)`, writes immutable `Transaction` (`CASH_IN`) + `TransactionEntry` (`CREDIT`), and returns the receipt.
- **Fund Transfer:**
  - Step 1 (Lookup): `GET /api/customer/accounts/lookup?accountNumber=...` validates the target account exists, is `ACTIVE`, and is not the sender's own account; returns recipient account number and full name for confirmation.
  - Step 2 (Execute): `POST /api/customer/transfers` runs inside `@Transactional`. Resolves both accounts, acquires `PESSIMISTIC_WRITE` locks in **ascending `BankAccount.id` order** (prevents deadlocks), verifies both are `ACTIVE`, calls `sender.withdraw(amount)` and `recipient.deposit(amount)`, writes immutable `Transaction` (`TRANSFER`) + two immutable `TransactionEntry` records (`DEBIT` for sender, `CREDIT` for recipient).
- **Admin Account Status Sync:** Activating or deactivating a customer updates both `User.status` and their `BankAccount.status`, increments `User.tokenVersion` (kicking out any active session if disabled), and logs an `ACCOUNT_ACTIVATED` / `ACCOUNT_DEACTIVATED` security event. Disabled accounts cannot log in, cash in, send transfers, or receive transfers.

### 5.6 REST API Contract *(Proposed call)*

All error responses use a consistent JSON shape: `{ timestamp, status, error, message, wittyMessage, fieldErrors? }`.

**Public & Auth**
- `GET /api/health` — Render health check (`{ status: "UP", app: "KabanKo" }`).
- `POST /api/auth/register` — Create customer account + bank account, returns JWT + user/account summary.
- `POST /api/auth/login` — Authenticate customer or admin, returns JWT + role + user summary.
- `POST /api/auth/logout` — Authenticated; increments `tokenVersion`, logs `LOGOUT`.
- `GET /api/auth/me` — Authenticated; returns current user profile, role, and (for customers) account summary.

**Customer (`/api/customer/**`, requires `ROLE_CUSTOMER` & `ACTIVE`)**
- `GET /api/customer/dashboard` — Account number, balance, totalCashIn, totalTransferredOut, totalReceivedIn, recentTransactions (latest 5).
- `POST /api/customer/cash-in` — `{ amount, note? }` -> immutable receipt + updated balance.
- `GET /api/customer/accounts/lookup?accountNumber=...` — Recipient confirmation details (`accountNumber`, `recipientName`).
- `POST /api/customer/transfers` — `{ recipientAccountNumber, amount, note? }` -> immutable receipt + updated balance.
- `GET /api/customer/transactions?filter=ALL|CASH_IN|INCOMING|OUTGOING&page=0&size=20` — Paginated transaction ledger with direction, counterparty, reference number, timestamp, amount, `balanceAfter`, status.
- `PUT /api/customer/security/password` — `{ currentPassword, newPassword }` -> hashes new password, increments `tokenVersion`, returns a fresh JWT so the active session stays signed in while old sessions are invalidated.
- `GET /api/customer/security/logs` — Recent security events for the logged-in customer.

**Admin (`/api/admin/**`, requires `ROLE_ADMIN` & `ACTIVE`)**
- `GET /api/admin/dashboard` — Aggregate stats (totalUsers, activeUsers, disabledUsers, totalSystemBalance, totalCashInVolume, totalTransferVolume, totalTransactions).
- `GET /api/admin/users?search=&status=ALL|ACTIVE|DISABLED&page=0&size=20` — Searchable customer list with account numbers, balances, and status.
- `GET /api/admin/users/{userId}` — Full customer account overview, recent transactions, and recent security logs (never passwords).
- `PATCH /api/admin/users/{userId}/status` — `{ status: "ACTIVE" | "DISABLED" }` -> toggles customer & account status.
- `GET /api/admin/transactions?search=&type=ALL|CASH_IN|TRANSFER&page=0&size=20` — System-wide immutable transaction monitor (searchable by reference number, username, or account number).
- `GET /api/admin/reports?period=daily|monthly` — Aggregated activity buckets (last 14 days for `daily`, last 12 months for `monthly`) with transaction count, cash-in volume, and transfer volume.

### 5.7 Frontend UX & Visual Direction *(Proposed call)*

- **Look & Tone:** Clean, modern fintech dashboard (crisp slate/emerald palette, high-contrast tabular numbers for `₱` amounts, responsive sidebar navigation on desktop and bottom/drawer navigation on mobile) paired with KabanKo's humorous microcopy (e.g., *"Welcome back, millionaire!"*, *"Your dreams are bigger than your balance."*, *"Nothing happened. You're financially inactive."*, *"Money has entered the building!"*).
- **Routes:**
  - `/login` — Customer login (also smartly routes `ADMIN` logins to `/admin`, with a subtle link to `/admin/login`).
  - `/register` — Customer sign-up showing auto-generated account number upon creation.
  - `/admin/login` — Dedicated Admin Portal login screen (rejects non-admin logins with a clear message).
  - `/dashboard` — Customer balance card, quick Cash-In / Transfer buttons, total cash-in & transferred cards, recent activity.
  - `/cash-in` — Quick preset amount chips (`₱100`, `₱500`, `₱1,000`, `₱5,000`) + custom input, confirmation modal, receipt card.
  - `/transfer` — 2-step flow: (1) enter recipient account number + lookup confirmation banner showing recipient name, (2) enter amount + note + confirmation modal -> receipt card with reference number.
  - `/transactions` — Filter tabs (`All`, `Cash In`, `Incoming`, `Outgoing`), search/pagination, reference number copy button.
  - `/security` — Change password form, account status badge, recent login/security log table, logout action.
  - `/admin` — Admin KPI cards + daily/monthly activity chart & table.
  - `/admin/users` — Search by username/account number, status filter, user detail modal/page (balance + transaction history + security logs), activate/deactivate button with confirmation.
  - `/admin/transactions` — All-platform transaction monitor with type filter and search.

---

## 6. Left to the Builder

- Exact Spring Boot 3.4.x / React / Vite / Tailwind / icon / charting package patch versions.
- Exact visual spacing, typography pairing, and responsive breakpoints (while adhering to the clean fintech + witty KabanKo aesthetic).
- Unit test and Spring Boot integration test structure (testing OOP domain methods, concurrency/validation rules, JWT revocation, customer flows, and admin flows).
- Exact wording of additional funny KabanKo microcopy and presentation `README.md` sections beyond the core examples in the reference spec.
