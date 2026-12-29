<div align="center">

<img src="frontend/src/assets/barya-avatar.png" alt="Barya — the KabanKo mascot" width="146" />

# KabanKo

> **"Your kaban, your rules."**

[![Version](https://img.shields.io/badge/version-v2.0.2-D8FF54?style=flat-square&labelColor=181818)](CHANGELOG.md)
[![Java](https://img.shields.io/badge/Java-25%20LTS-181818?style=flat-square&logo=openjdk&logoColor=D8FF54)](backend/pom.xml)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5.16-C575F8?style=flat-square&logo=springboot&logoColor=181818)](backend/pom.xml)
[![React](https://img.shields.io/badge/React-19-181818?style=flat-square&logo=react&logoColor=D8FF54)](frontend/package.json)
[![PWA](https://img.shields.io/badge/PWA-Installable-D8FF54?style=flat-square&labelColor=181818)](frontend/vite.config.ts)
[![Live Demo](https://img.shields.io/badge/Live%20App-kabanko.vercel.app-C575F8?style=flat-square&labelColor=181818)](https://kabanko.vercel.app)

KabanKo is a full-stack Filipino-inspired digital banking simulation built with **Java 25 + Spring Boot 3.5**, **React 19 + TypeScript + Tailwind CSS v4**, and **PostgreSQL 17 on Supabase** — combining serious fintech backend engineering (`BigDecimal`, `NUMERIC(19,2)`, pessimistic row locks, immutable double-entry ledger, stateless JWT revocation) with an original **Neo-Brutalist Zine** UI (**Acid Lime `#D8FF54`**, **Electric Lavender `#C575F8`**, **Deep Charcoal `#181818`**), **Light & Dark modes**, **QR Pay**, and an **installable PWA**.

**[Live App](https://kabanko.vercel.app)** &middot; **[Admin Portal](https://kabanko.vercel.app/admin/login)** &middot; **[API Health](https://kabanko-api.onrender.com/api/health)** &middot; **[Changelog](CHANGELOG.md)**

</div>

> [!NOTE]
> **Cloud-Only Architecture:** KabanKo runs in production on **Vercel + Render + Supabase PostgreSQL** (`ap-southeast-1`, Singapore). **LAN mode is intentionally disabled** — Spring Boot serves the REST API only, and React is deployed as an independent SPA/PWA on Vercel.

---

## Screenshots (v2.0.2 Neo-Brutalist Zine UI)

### Login & Customer Dashboard — Light Mode & Dark Mode

| Login Page (Production — No Demo Box) | Customer Dashboard — Light Mode |
| :---: | :---: |
| <img src="docs/screenshots/login.jpg" alt="KabanKo Login Page" width="100%" /> | <img src="docs/screenshots/dashboard.jpg" alt="KabanKo Customer Dashboard (Light Mode)" width="100%" /> |

| Customer Dashboard — Dark Mode | Transfer Page — Dark Mode |
| :---: | :---: |
| <img src="docs/screenshots/dashboard-dark.jpg" alt="KabanKo Customer Dashboard (Dark Mode)" width="100%" /> | <img src="docs/screenshots/transfer.jpg" alt="KabanKo Transfer Page (Dark Mode)" width="100%" /> |

### KabanKo QR Pay & Mobile Experience

| My KabanKo QR (Pure-White Quiet Zone) | Scan KabanKo QR (Native Fast Scanner) | Mobile Dashboard (Light) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/my-qr.jpg" alt="My KabanKo QR Modal" width="100%" /> | <img src="docs/screenshots/scan-qr.jpg" alt="Scan KabanKo QR Modal" width="100%" /> | <img src="docs/screenshots/dashboard-mob.jpg" alt="KabanKo Mobile Dashboard" width="220" /> |

### Administrator Portal — Light Mode, Dark Mode & Database

| Admin Overview — Light Mode | Admin Overview — Dark Mode |
| :---: | :---: |
| <img src="docs/screenshots/admin-dashboard.jpg" alt="Admin Dashboard (Light Mode)" width="100%" /> | <img src="docs/screenshots/admin-dashboard-dark.jpg" alt="Admin Dashboard (Dark Mode)" width="100%" /> |

| Inspect User Modal (Portaled) | Admin Settings & Change Password | Supabase Schema Visualizer (`kabanko-db`) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/admin-users-modal.jpg" alt="Admin Inspect User Modal" width="100%" /> | <img src="docs/screenshots/admin-settings.jpg" alt="Admin Settings Page" width="100%" /> | <img src="docs/screenshots/supabase-schema.jpg" alt="Supabase Schema Visualizer" width="100%" /> |

---

## Features at a Glance

### Neo-Brutalist Zine Design (`v2.0.x`)
- **100% Original KabanKo Identity:** Acid Lime (`#D8FF54`), Electric Lavender (`#C575F8`), Deep Charcoal (`#181818`), Elevated Dark (`#232323`), Pure White (`#FFFFFF`), Cool Tile Gray (`#F5F5F7`), and category accents (`#F44398`, `#FF9B3D`, `#5CA9FB`).
- **Typography & Stickers:** **`Inter Tight`** geometric grotesque headings/body paired with **`Instrument Serif`** italic emphasis words, plus pure-CSS/SVG stickers (`ZineTapeSticker`, `TornBadgeSticker`, `StampSticker`, `LimeDoodlePill`, `SmileySticker`) and `SplitPesoAmount` (bold whole pesos + smaller raised centavos).
- **Matching Geometric Brand Mark:** Crisp Acid Lime `K` + vault pediment + Electric Lavender `₱` coin inside a `#181818` squircle across the app, favicon, QR center badge, and PWA launcher icons.
- **Full Light Mode & Dark Mode:** Toggleable across every customer, admin, and auth screen with smooth View Transitions and persisted `localStorage` preference (`kabanko_theme`).

### Customer Portal
- **Email or PH Mobile Authentication:** Sign up with full name, email address, required **Philippine mobile number** (`09XXXXXXXXX` / `+63` normalized automatically as your account number), password, and confirm password — assigns a random SVG avatar from 12 choices. Sign in with either your email or mobile number.
- **Streamlined Dashboard Workspace:** Tilted Acid Lime **`KabanKoCardDeck`** (`Lime` / `Lavender` / `Obsidian`), unobstructed `Total Balance` with hide/show toggle, copyable PH mobile pill, single-row 4-tile Quick Actions (`Top up`, `Send funds`, `Ledger`, `Settings`), dedicated Electric Lavender **QR Pay** banner (`My QR` / `Scan QR`), desktop **"What do you want to do *today?*"** action stack, **Send Again** recent contacts, Charcoal **`Your Flow`** multi-segment Donut Chart (with **Bars** toggle), and **Recent Transactions**.
- **QR Pay (Generate, Receive & Fast Native Scan):**
  - **My QR:** Per-user QR code with KabanKo center logo badge (`qrcode.react`), `.qr-pure-white` quiet zone for dark-mode scanning, optional **request specific amount & note** toggle, **Copy Pay Link**, and branded **Download QR PNG** export.
  - **Scan QR:** Lightweight single-stream `<video>` + `getUserMedia` scanner using hardware-accelerated native **`BarcodeDetector`** (Chrome/Edge/Android) with a **`jsQR`** fallback (Safari/Firefox) for both live camera and **Upload Image** — plus Refocus, Flip, Zoom, and Flash/Torch controls.
- **Redesigned Cash In, Transfer & Transactions:** Charcoal hero headers, live `SplitPesoAmount` *After Top Up* preview, tactile preset cards (`Snack fund`, `Milk tea run`, `Popular`, `Kaban boost`), two-step recipient verification, **Recent Contacts**, animated checkout stage (`TransactionFlowStage`), deadlock-safe atomic transfers, circular colored direction icon rows, and unique `TXN-YYYYMMDD-XXXXXX` receipts.
- **Tabbed Settings (`/settings`):** Account Settings (theme toggle, 12-avatar picker, **Install KabanKo App** PWA card, change password), **Report Issue** (preset issues + instant answers + `Other` + optional `TXN-...` ref), and **Security Activity Logs**.

### Administrator Portal
- **Role-Gated Admin Login (`/admin/login`):** Rejects customer accounts (*"Nice hustle, wrong vault door."*).
- **Bento Overview Dashboard (`/admin`):** Acid Lime System Balance hero KPI, active/disabled user pills, stacked `#D8FF54` + `#F44398` daily (`14d`) / monthly (`12m`) volume chart (`Asia/Manila`), Charcoal **Volume Mix** donut ring, and Period Breakdown table.
- **User Management (`/admin/users`):** Search/filter customers, toggle `ACTIVE` / `DISABLED` status with confirmation, and inspect profiles, transactions, and security logs inside a centered portaled modal (**password hashes never exposed**).
- **Transactions & Atomic Reversals (`/admin/transactions`):** Filter platform-wide transactions and execute compensating double-entry **`REVERSAL`** entries.
- **Problem Reports Inbox & Viewport-Safe Notification Bell (`/admin/reports`):** Live unread notification bell (`fixed inset-x-3` on mobile, anchored popover on desktop) for new sign-ups and submitted reports, status/note updates, and one-click reversal from linked tickets.
- **Admin Settings & Change Password (`/admin/settings`):** Theme toggle, **Install KabanKo App** PWA card, Admin Account summary, **Change Admin Password** (BCrypt, `tokenVersion` revocation, fresh JWT), and admin security activity logs.

### Installable PWA
- Powered by `vite-plugin-pwa` with Web App Manifest (`standalone`, `#181818` theme/background, shortcuts for **Cash In**, **Transfer**, and **Scan QR**), auto-updating Workbox service worker, `InstallAppCard`, and floating `OfflineBanner`.
- **Banking-Safe Caching:** Caches static UI shell assets and Google Fonts only — `/api/**` and `*.onrender.com` are explicitly **`NetworkOnly`**.

---

## Architecture

```mermaid
flowchart LR
    User["Browser / PWA (Customer & Admin)"] --> Vercel["Vercel (React 19 + Vite SPA)<br/>kabanko.vercel.app"]
    Vercel -->|"HTTPS REST + Bearer JWT<br/>(VITE_API_BASE_URL)"| Render["Render (Spring Boot 3.5 API)<br/>Docker Java 25 · Singapore"]
    Render -->|"JDBC IPv4 Session Pooler :5432<br/>(SSL Required)"| Supabase["Supabase (PostgreSQL 17)<br/>Flyway V1 → V3"]
```

- **Money Precision:** `BigDecimal` (scale 2) in Java and `NUMERIC(19,2)` in SQL — zero `float`/`double`.
- **Stateless Auth & Instant Revocation:** HS256 JWT (`Authorization: Bearer <token>`) checked against `user.status == ACTIVE` and `claim.ver == user.tokenVersion` on every request.

---

## Database Schema (Flyway `V1`–`V3`)

| Migration | Tables / Changes |
| --- | --- |
| [`V1__init_schema.sql`](backend/src/main/resources/db/migration/V1__init_schema.sql) | `users`, `bank_accounts`, `transactions`, `transaction_entries` (double-entry audit), `account_security_logs` |
| [`V2__add_user_avatar.sql`](backend/src/main/resources/db/migration/V2__add_user_avatar.sql) | Adds `avatar_id` (`VARCHAR(32)`, default `'sprout'`) to `users` |
| [`V3__reports_notifications_and_reversals.sql`](backend/src/main/resources/db/migration/V3__reports_notifications_and_reversals.sql) | Adds `reversed_transaction_id` unique self-FK on `transactions`, plus `problem_reports` and `admin_notifications` |

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Java `25` LTS, Spring Boot `3.5.16` (Web, Data JPA, Security, Validation), Flyway (`V1`–`V3`), JJWT `0.12.6`, Maven Wrapper |
| **Database** | PostgreSQL `17` (Supabase Session Pooler in prod), H2 in PostgreSQL mode (dev/test) |
| **Frontend** | React `19`, TypeScript, Vite `8`, Tailwind CSS `v4`, React Router `7`, Axios, Lucide React, `Inter Tight` + `Instrument Serif` |
| **QR Pay & PWA** | `qrcode.react`, native `BarcodeDetector` + `jsQR`, `vite-plugin-pwa` (Workbox `NetworkOnly` for APIs) |
| **Testing** | JUnit 5 / Spring Boot Test (`69` backend tests), Vitest + Testing Library (`43` frontend tests) |
| **Deployment** | Docker (`eclipse-temurin:25-jre-alpine`), Render, Vercel, Supabase |

---

## Local Development

```powershell
# Windows PowerShell — Terminal 1 (Backend on :8080, dev H2 + seeded accounts)
cd backend
.\mvnw.cmd spring-boot:run

# Windows PowerShell — Terminal 2 (Frontend on :5173)
cd frontend
npm.cmd install
npm.cmd run dev
```

Seeded **dev-only** accounts:
- **Customer 1:** `juan@kabanko.ph` / `09171001001` / `Juan@1234`
- **Customer 2:** `maria@kabanko.ph` / `09172002002` / `Maria@1234`
- **Admin:** `admin` / `Admin@1234` (`/admin/login`)

```powershell
# Run tests & production builds
cd backend; .\mvnw.cmd test
cd frontend; npm.cmd test -- --run; npm.cmd run build
```

---

## Educational Disclaimer

KabanKo is a **banking simulation built strictly for educational and presentation purposes**.
- No real Philippine Pesos (`₱`), real bank accounts, SMS/email OTPs, or external payment networks are involved.
- Never commit `.env` files, database passwords, or JWT secrets to Git. Use [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example) as templates only.

<div align="center">

<sub>Built with Java 25, Spring Boot, React &amp; ☕ &middot; Version <strong>v2.0.2</strong> &middot; See <a href="CHANGELOG.md">CHANGELOG.md</a> for full release history.</sub>

</div>
