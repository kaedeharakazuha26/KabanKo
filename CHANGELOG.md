# Changelog

All notable changes to **KabanKo** (*"Your kaban, your rules."*) are documented here.

This project follows [Semantic Versioning](https://semver.org/):
- **MAJOR** (`X.0.0`) — breaking API/schema changes or full architectural overhauls.
- **MINOR** (`1.X.0`) — new features, pages, mascot artwork, or major UI upgrades.
- **PATCH** (`1.1.X`) — bug fixes, copy tweaks, or small polish changes.

Whenever adding or editing features, bump the version together in:
1. `frontend/package.json` (`"version"`)
2. `backend/pom.xml` (`<version>`)
3. `backend/src/main/resources/application.yml` (`kabanko.version`)
4. This `CHANGELOG.md` (and tag the merged `main` commit as `vX.Y.Z`).

---

## [2.0.2] - 2026-12-29

### Fixed
- **Mobile Admin Notification Popover Clipping (`AdminLayout.tsx`):** Switched mobile positioning from `absolute right-0` (which pushed the left side off-screen on phones) to viewport-centered `fixed inset-x-3 top-14` while preserving `md:absolute md:right-0 md:w-[350px]` on desktop. Hardened dark-mode popover opacity (`#1e1e1e`) so Acid Lime cards never bleed through notification text.

### Docs
- Updated `README.md` and `docs/screenshots/` with the new Neo-Brutalist Zine UI in **both Light Mode & Dark Mode** (plus PWA & fast native QR scanner notes through `v2.0.2`).

---

## [2.0.1] - 2026-12-29

### Added & Changed
- **Matching v2.0 Brand Logo & PWA Icons:** Replaced the legacy green bank mark with a crisp geometric Acid Lime (`#D8FF54`) + Electric Lavender (`#C575F8`) + Deep Charcoal (`#181818`) `K` + vault pediment + `₱` coin emblem across `kabanko-logo-mark.png`, `favicon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, and `apple-touch-icon.png`.
- **Login Dark Mode Logo Contrast Fix (`AuthShell.tsx`):** Removed the white pill behind the logo that caused `"Kaban"` to disappear in dark mode; renders crisp `inverted` `KabanKo` directly on the `#181818` header in both light and dark modes.
- **Trimmed Redundant Dashboard Menus (`DashboardPage.tsx`):** Simplified Quick Actions to a sleek single-row 4-tile bar (`Top up`, `Send funds`, `Ledger`, `Settings`), kept `My QR` and `Scan QR` once inside the Electric Lavender QR Pay banner, and hid the duplicate Action Hub stack on mobile where the bottom dock already offers instant Cash In & Transfer access.
- **Avatar Ring Fix (`DashboardPage.tsx`, `CustomerLayout.tsx`, `TransferPage.tsx`):** Fixed elliptical outer lavender rings around `UserAvatar` by centering wrappers with `inline-flex items-center justify-center`.
- **Redesigned Cash In, Transfer & Transactions Pages:**
  - `CashInPage.tsx`: Charcoal hero header with `SplitPesoAmount` live balance & *After Top Up* preview, tactile preset amount cards with Acid Lime active state, oversized bold peso input, and neo-brutalist receipt.
  - `TransferPage.tsx`: Charcoal header + Acid Lime active step pills, rounded `Scan QR` / `My QR` pills, lavender-ringed recent contacts, Electric Lavender verified recipient card, quick-pick chips, and Hot Pink outgoing receipt badge.
  - `TransactionsPage.tsx`: Charcoal ledger header with record & timezone pills, rounded pill filter tabs, circular colored direction icon rows matching the Dashboard, and pill pagination.

---

## [2.0.0] - 2026-12-29

### Added & Changed
- **Complete Neo-Brutalist Zine Rebrand (100% original KabanKo identity, desktop + mobile):**
  - Adopted bold high-contrast palette: Acid Lime (`#D8FF54`), Electric Lavender (`#C575F8`), Deep Charcoal (`#181818`), Elevated Dark (`#232323`), Pure White (`#FFFFFF`), Cool Tile Gray (`#F5F5F7`), and category accents (`#F44398`, `#FF9B3D`, `#5CA9FB`).
  - Paired **`Inter Tight`** geometric grotesque headings/body with **`Instrument Serif`** italic emphasis words (`today?`, `Barya!`, `club!`, `vault.`).
  - Created reusable pure-CSS/SVG sticker & typography components: `KabanKoStickers.tsx` (`ZineTapeSticker`, `TornBadgeSticker`, `StampSticker`, `LimeDoodlePill`, `SmileySticker`) and `SplitPesoAmount.tsx` (bold whole pesos + smaller raised centavos).
  - **Customer Dashboard (`DashboardPage.tsx`):** Rebuilt into a Neo-Brutalist Bento layout with the tilted Acid Lime `KabanKoCardDeck`, unobstructed split hero balance, rounded quick-action tiles, Electric Lavender **Barya QR Pay** banner, Charcoal **"What do you want to do *today?*"** action stack, **Send Again** contacts, and **Recent Transactions**.
  - **Activity Chart (`ActivityDynamicsCard.tsx`):** Rebuilt on `#181818` Charcoal with a thick multi-segment Donut Chart (`Cash In`, `Received`, `Sent Out`, `Reversals`), centered total + inflow share pill, borderless colored-circle breakdown rows, and a **Bars** view toggle.
  - **Admin Portal & Modals:** Re-styled `AdminDashboardPage.tsx` (Acid Lime System Balance KPI card, `#D8FF54` + `#F44398` stacked volume chart, Charcoal Volume Mix donut), `AdminLayout.tsx`, `AdminSettingsPage.tsx`, `CustomerLayout.tsx`, `AuthShell.tsx`, `Logo.tsx`, `MyQrModal.tsx` (`.qr-pure-white` quiet zone for dark-mode scanning), `ScanQrModal.tsx`, `TransactionFlowStage.tsx`, `InstallAppCard.tsx`, `OfflineBanner.tsx`, and `SiteOpenIntro.tsx`.
  - Fixed button text contrast on active `btn-kabanko-gradient` pills/buttons across `ReportProblemSection.tsx`, `SecurityPage.tsx`, `AdminReportsPage.tsx`, `AdminTransactionsPage.tsx`, and `AdminUsersPage.tsx` (dark `#181818` ink on `#D8FF54` Acid Lime).
  - Updated PWA manifest `theme_color` and `background_color` to `#181818`.

---

## [1.15.1] - 2026-12-29

### Fixed
- **QR Scanner crash, lag & double-start race condition (`ScanQrModal.tsx`):**
  - Replaced `html5-qrcode` (~370 KB heavier, caused double-start race condition between `getCameras()` and `start()` that crashed mobile Chrome WebViews) with a direct single-stream `<video>` + `getUserMedia` loop.
  - Uses hardware-accelerated native **`BarcodeDetector`** on Android/Chrome/Edge with a lightweight **`jsQR`** (`640px` max, `180ms` throttled) fallback for Safari/Firefox — both live camera and **Upload Image**.
  - Kept clean **Refocus**, **Flip** camera, **Zoom slider**, and **Torch/Flash** controls with instant `track.stop()` cleanup.
- **PWA installability & Android WebAPK reliability (`vite.config.ts`, `vercel.json`, `InstallAppCard.tsx`):**
  - Added explicit `id: '/'`, changed `start_url` from `/dashboard` (which redirected logged-out users to `/login`) to `'/'`, added `prefer_related_applications: false` and `categories: ['finance']`.
  - Excluded `registerSW.js` and `*.png` explicitly in `vercel.json` rewrites and added cache headers for `/registerSW.js`.
  - Added guidance note in `InstallAppCard.tsx` reminding users to install from Chrome/Safari (not Messenger/Facebook in-app browsers) and allow ~10s on Android for WebAPK icon creation.

---

## [1.15.0] - 2026-12-29

### Added
- **Installable Progressive Web App (PWA):**
  - Added `vite-plugin-pwa` with Web App Manifest (`standalone` display, `#0c2e22` theme/background, shortcuts for **Cash In**, **Transfer**, and **Scan QR**) and auto-updating Workbox service worker.
  - **Banking-safe caching:** Caches only static UI shell assets and Google Fonts — `/api/**` and `*.onrender.com` requests are explicitly **`NetworkOnly`** (balances, transactions, and JWTs are never cached).
  - Generated crisp app icons (`pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`) from the official KabanKo logo mark on deep-forest `#0c2e22`.
  - Added `usePwaInstall.ts` hook, **`InstallAppCard.tsx`** inside Customer & Admin Settings (one-tap native prompt on Android/Chrome/Edge, iOS Safari Home Screen guide, Installed badge), and **`OfflineBanner.tsx`** floating notice.
  - Updated `frontend/index.html` with iOS/Android PWA meta tags and `frontend/vercel.json` with no-cache headers for `/sw.js` and `/manifest.webmanifest`.

---

## [1.14.1] - 2026-12-29

### Fixed
- **QR scanner camera autofocus & lens controls (`ScanQrModal.tsx`):**
  - Requests HD camera resolution (`1280×720`) and **continuous autofocus** (`focusMode: 'continuous'`) instead of default low-res constraints.
  - Selects the **primary rear lens** via `Html5Qrcode.getCameras()` (avoiding fixed-focus ultra-wide/macro lenses on multi-camera phones).
  - Enabled native hardware-accelerated `BarcodeDetector` (`useBarCodeDetectorIfSupported: true`) and responsive `qrbox` sizing at `15 fps`.
  - Added **Tap-to-Refocus / Refocus button** (with animated reticle pulse), **Switch lens** button, **hardware Zoom slider**, and **Torch/Flash toggle** (when supported by the device camera).

---

## [1.14.0] - 2026-12-29

### Added
- **KabanKo QR Pay (Receive via QR, Per-User QR Generation & Scan to Send):**
  - Added `frontend/src/lib/qr.ts` to build/parse validated deep-link URLs (`/transfer?to=09XXXXXXXXX[&amount=...][&note=...]`) with zero credentials or trusted names embedded.
  - Added **`MyQrModal.tsx`** (`qrcode.react`) with KabanKo center logo badge, optional **request specific amount & note** toggle, **Copy Pay Link**, and branded **Download QR PNG** card export.
  - Added **`ScanQrModal.tsx`** (`html5-qrcode`) supporting both **Live Camera** scanning and **Upload QR Image** fallback, with clean camera shutdown and validation against non-KabanKo QR codes.
  - Integrated **My QR** & **Scan QR** quick actions into `DashboardPage.tsx` and Step 1 of `TransferPage.tsx`, plus deep-link `?to=&amount=&note=&scan=1` handling that automatically runs backend recipient verification.

---

## [1.13.3] - 2026-12-29

### Removed
- **Sidebar collapse toggle & collapsed state:** Removed the floating chevron collapse/expand button, `collapsed` state, `localStorage` keys, and collapsed-rail tooltips from both `CustomerLayout.tsx` and `AdminLayout.tsx`. Both desktop sidebars now stay cleanly expanded (`w-[248px]`).

---

## [1.13.2] - 2026-12-29

### Fixed
- **Clipped/mispositioned modals (`Inspect User`, `ConfirmModal`, `ReverseTransactionModal`):** Fixed a CSS containing-block trap where `fill-mode: both` on `route-enter`, `tab-panel-enter`, and `stagger-rise` animations left `transform`/`filter` permanently active on `<main>` ancestors, causing `position: fixed` modals to clip against `<main>` instead of centering over the viewport. Switched those animations to `backwards` with `transform: none; filter: none;`, excluded `.fixed`/`[role="dialog"]` from stagger animations, and rendered all three modals via `createPortal(..., document.body)` with soft backdrop blur.

---

## [1.13.1] - 2026-12-29

### Fixed
- **Admin notification popover layout bug:** Replaced `.glass-sidebar` (whose unlayered `position: relative` overrode Tailwind's `absolute`) on the notification bell dropdown with a dedicated `.glass-popover` class so the menu floats cleanly over the page instead of stretching the top bar.
- **Removed desktop Admin top navbar bar:** Dropped the full-width translucent bar and `Vault Control Center` label on desktop (`AdminLayout.tsx`) while keeping the floating **Notification Bell** and **Theme Toggle** buttons right-aligned above the workspace (compact bar preserved on mobile).

---

## [1.13.0] - 2026-12-29

### Added
- **Admin Settings tab & Change Admin Password (`/admin/settings`):** Added a **Settings** link to the Admin desktop sidebar and mobile dock (`AdminLayout.tsx`) with a glossy frosted-glass `AdminSettingsPage.tsx` containing an **Appearance** Light/Dark toggle, **Admin Account** summary card, **Change Admin Password** form (validation, show/hide toggles, session token refresh), and **Security Activity Logs**.
- **Admin security endpoints (`AdminController.java`):** Added `ADMIN`-only `PUT /api/admin/security/password` (verifies current password, hashes with BCrypt, revokes older admin JWTs via `tokenVersion`, records `PASSWORD_CHANGED`, returns fresh token) and `GET /api/admin/security/logs`.

---

## [1.12.0] - 2026-12-28

### Changed
- **Enhanced translucent frosted glass UI (`AmbientGlassBackdrop.tsx` & `index.css`):** Deepened the glassmorphism system across Customer, Admin, and Auth portals to closely match the **Glass Sidebar UI** reference — added vivid blurred ambient orbs (including an electric-lime shard behind the floating sidebar rail, seafoam-mint, sunlit gold, and admin coral blooms) so frosted glass genuinely refracts color underneath.
- **Lowered glass surface opacities & stronger blur:** Refined `.glass-sidebar`, `.glass-topbar`, `.glass-dock`, `.card-soft`, `.card-soft-solid`, and `.lucent-card` with deeper `backdrop-filter: blur(24-30px) saturate(185-200%)`, diagonal specular gloss sheen (`::before`), and luminous rim highlights; added `.glass-pill` helper for translucent badges and chips.
- **Fixed dark mode glass override:** Removed a duplicate `html.dark .card-soft` / `html.dark .card-soft-solid` block that previously forced dark-mode cards back to solid opaque backgrounds, restoring true smoky frosted glass in dark mode.
- **Render deployment config:** Added explicit `SPRING_PROFILES_ACTIVE=prod` and `DB_POOL_SIZE=5` entries in `render.yaml` to match `backend/.env.example`.

---

## [1.11.0] - 2026-12-26

### Added
- **Floating collapsible glossy glass sidebars:** Both Customer (`CustomerLayout`) and Admin (`AdminLayout`) portals now feature a desktop **collapsible frosted-glass sidebar rail** (`68px` pill ↔ `248px` panel, persisted in `localStorage`) with edge chevron toggle, specular top rim, hover tooltips when collapsed, and live status/report badges.
- **Site opening splash intro (`SiteOpenIntro.tsx`):** Smooth glossy emerald/lime brand reveal on fresh page load (respects `prefers-reduced-motion`).
- **Route, tab, and diagonal theme transitions:** Keyed blur-to-sharp transitions (`animate-route-enter`) when switching any Customer or Admin page, smooth `[role="tabpanel"]` fades, and diagonal View Transitions wipe (`::view-transition-new(root)`) when toggling dark/light mode.

### Changed
- **Glossy frosted glass design branding:** Upgraded card surfaces (`.card-soft`, `.card-soft-solid`, `.lucent-card`), topbars, floating mobile docks, and ambient mesh canvases (`.glass-canvas-customer`, `.glass-canvas-admin`) across Customer, Admin, and Auth pages with true `backdrop-filter` blur, specular edge highlights, and hero gloss overlays in both light and dark modes.

---

## [1.10.0] - 2026-12-23

### Added
- **Money-flow animations for Top Up & Send Funds (`TransactionFlowStage.tsx`):** Inspired by the Acre Transfer & Glassy Payment Checkout V2 reference videos — while processing, a warm glowing card floats with sweeping glass shimmer, pulsing security shield/wallet icon, flying gold `₱` coins, and progress track; on completion, it morphs smoothly to evergreen vault green with an animated SVG checkmark stroke draw and celebratory coin settle.
- **Global view & chart animations:** Added staggered section entrance transitions (`main > div > *`) across all Customer & Admin pages, electric-lime **sparkline stroke-draw** on `/dashboard`, **donut ring sweep** on `/admin`, and smooth motion guards respecting `prefers-reduced-motion`.

---

## [1.9.0] - 2026-12-23

### Changed
- **Lucent-inspired Admin Portal (desktop & mobile):**
  - Replaced the Admin sidebar with a sleek **top sliding-mint pill navigation bar** (`#38cba0`) on desktop + floating pill bottom dock on mobile, giving tables and charts full-width breathing room.
  - Redesigned `/admin` with a **deep forest-charcoal (`#111916`/`#1a2621`) Bento grid**, compact KPI cards, **stacked seafoam-mint (`#2ec7a0`) & coral (`#ff8166`) volume bar chart**, and **Volume Mix Donut Ring** card (supporting both light & dark modes).
- **Acre-inspired Customer UI (desktop & mobile):**
  - Built a responsive **2-column desktop workspace** on `/dashboard` featuring the deep forest-green balance hero (`#0c2e22` → `#0f3729`), live **electric-lime sparkline (`#d9f970`)**, time-range pills (`1W` / `1M` / `3M` / `1Y` / `ALL`), balance hide/show toggle, and interactive **brushed metallic `KabanKoCardDeck`** (`Graphite`, `Evergreen`, `Pearl` skins with EMV chip, masked PH mobile last-4, and frozen overlay when disabled).
  - Updated Customer desktop sidebar & mobile dock active pills to match the deep-forest + lime palette.

---

## [1.8.1] - 2026-12-22

### Changed
- **Exact reference reel color palette:** Sampled exact hex colors directly from the uploaded reel and shifted both light and dark modes away from teal-emerald to true charcoal obsidian (`#0a0a0a` / `#171717`), clean off-white canvas (`#f7f7f5` / `#ffffff`), botanical leaf green (`#65c884` / `#72cc8a` / `#a4e3b1` / `#427a4e` / `#0c3b1f`), and sunlit coin gold (`#f1dc59`).

---

## [1.8.0] - 2026-12-22

### Changed
- **Fintech Obsidian & Mint UI redesign (inspired by user's reference reel):**
  - Replaced the Dashboard balance hero with a high-contrast **obsidian-emerald card** featuring an interactive `< Pill >` carousel (`Available Balance` / `Deposits` / `Received` / `Sent Out`) with smooth `card-swap` motion, floating gold `₱` coin badge, and vibrant mint primary CTA.
  - Added the **bright-mint striped `Activity Dynamics` chart card** with rising animated bars, interactive tap/hover selection, floating obsidian tooltip pills (`₱X,XXX.XX`), and `Bars` / `Ratio` toggle.
  - Upgraded Dashboard quick actions to sleek **circular icon buttons** (vibrant mint primary `Top up` + crisp obsidian secondary buttons) and Send Again contacts to checked mint-ring avatars.
  - Upgraded mobile navigation in both Customer & Admin portals to a **floating rounded-pill dock** with dark obsidian / bright mint active state.

---

## [1.7.0] - 2026-12-22

### Added
- **Dark Mode theme:** Added a full emerald-obsidian dark mode palette with zero-FOUC boot persistence (`localStorage`), global `<ThemeToggle />` buttons across Auth, Customer, and Admin headers/sidebars, and an **Appearance** Light/Dark selector inside **Settings → Account Settings**.
- **Refined UI motion:** Added subtle page entrance transitions (`animate-page-enter`), smooth ambient hero balance glow drift (`animate-hero-glow`), animated Sun/Moon icon transitions, and smooth color transitions when toggling themes.

---

## [1.6.0] - 2026-12-22

### Added
- **Transparent animated Barya wave & wink (`barya-wave-wink.webp`):** Converted the wave/wink MP4 into a crisp alpha-transparent animated WebP for the auth pages.

### Changed
- **Compact UI scale across every page:** Adjusted root typography scaling (`13.5px` mobile / `14px` desktop) plus tighter Balance hero card, bottom navigation, and layout spacing for a sleeker, better-proportioned look on both mobile and desktop.

---

## [1.5.1] - 2026-12-22

### Changed
- **Tabbed Settings page:** Separated **`Account Settings`** (profile picture, account status, change password), **`Report Issue`** (interactive problem reporting + instant help + submitted reports), and **`Security Activity Logs`** into three distinct accessible tabs inside `/settings` (synced via `?tab=account|report|logs`).

---

## [1.5.0] - 2026-12-21

### Added
- **Official KabanKo ribbon `K` logo & favicon:** Replaced the monogram mark with the transparent emerald-mint ribbon `K` + `₱` coin emblem (`kabanko-logo-mark.png` & `/favicon.png`).
- **Report a Problem in Settings:** Added interactive clickable issue cards with instant ready-made answers (`Wrong transfer`, `Duplicate deduction`, `Missing cash-in`, `Unauthorized activity`, `Login/security`, and custom **`Other`** problem typing), transaction reference number attachment (picked from recent transactions or typed manually), and personal report tracking.
- **Admin Reports tab (`/admin/reports`):** Dedicated inbox for reviewing customer problem reports with status filtering (`Open`, `In Review`, `Resolved`, `Rejected`), attached transaction summary, resolution notes, and one-click transaction reversal.
- **Admin Notification Bell:** Live notification bell in the Admin Portal highlighting new problem reports (`NEW_REPORT`) and new registered users (`NEW_USER`), with unread badge counter, quick jump navigation, and mark-all-read support.
- **Atomic Transaction Reversal (`V3__reports_notifications_and_reversals.sql`):** Admins can reverse completed `TRANSFER` and `CASH_IN` transactions (from either `/admin/reports` or `/admin/transactions`) using deterministic row locking and append-only immutable `REVERSAL` ledger entries, refunding/restoring customer balances safely without mutating history.
- **Recent Contacts (`GET /api/customer/contacts/recent`):** Deduplicated friends & family contact strip with each person's real profile avatar on both `/dashboard` (**Send Again**) and `/transfer` (1-click instant recipient selection + `?to=` deep link).

### Changed
- **Renamed `Security` tab → `Settings`** across customer navigation, dashboard quick actions, and page heading (keeping `/security` working alongside `/settings`).
- Shortened `Confirm password` placeholder on `/register` to `Re-enter` so it never truncates on narrower viewports.

---

## [1.4.0] - 2026-12-21

### Added
- **Email & PH mobile login:** Customers sign up with a required **email address** (plus PH mobile number) and can log in using **either** their email address or PH mobile number.
- **Confirm password on Sign Up:** Added required `Confirm password` input with visibility toggle and match validation on `/register`.
- **12 customizable user profile avatars (`V2__add_user_avatar.sql`):** Added `users.avatar_id` (randomly assigned on signup, distinct from Barya the mascot!), `PUT /api/customer/security/avatar`, and a 12-avatar picker in `/security` (`sprout`, `sunbeam`, `ocean`, `peach`, `berry`, `indigo`, `coral`, `honey`, `mint`, `sky`, `plum`, `citrus`).

### Changed
- **Removed redundant mascot icon in `Logo`:** Top-left `KabanKo` wordmark now uses a clean geometric emerald-teal **K** vault monogram so Barya isn't doubled beside the `"Barya says"` card.
- **Cleaner Customer Dashboard:** Removed the `Total Cash In`, `Total Transferred Out`, and `Total Received In` summary card row from `/dashboard`.

---

## [1.3.0] - 2026-12-21

### Changed
- **Philippine mobile numbers as account numbers:** Customers now provide a required Philippine mobile number during registration (`09171234567`, `+639171234567`, `639171234567`, or formatted with spaces/dashes), normalized everywhere to canonical 11-digit `09XXXXXXXXX` and stored in `bank_accounts.account_number` (unique).
- **Transfer lookup normalization:** `/transfer` accepts formatted PH mobile numbers (spaces, hyphens, `+63`) and resolves them cleanly without dash mismatches.
- **Dev demo accounts:** Updated `juan` (`09171001001`) and `maria` (`09172002002`) and displayed their mobile numbers on the dev login chips.

---

## [1.2.1] - 2026-12-21

### Fixed
- **Removed white box behind Barya mascot:** Replaced `mix-blend-multiply` JPGs (which blended against isolated opacity stacking contexts and showed a white square) with true flood-filled **transparent PNGs** (`barya-wave.png`, `barya-tilt.png`, `barya-avatar.png`, `barya-avatar-wink.png`) with soft drop shadows.

### Removed
- **Removed running mode & patrol strips:** Removed `BaryaRunner`, the `Wave / Run` toggle, running assets (`barya-run-a.jpg`, `barya-run-b.jpg`), and dashboard patrol strips — keeping the crisp **wink & wave** animation everywhere.

---

## [1.2.0] - 2026-12-21

### Added
- **Multi-pose frame-by-frame Barya character animation:** Generated matching pose illustrations (`barya-tilt.jpg`, `barya-run-a.jpg`, `barya-run-b.jpg`) and cropped `barya-avatar-wink.jpg`.
- **Head-tilt & wink animation everywhere:** `BaryaHero` (auth pages) and `BaryaAvatar` (Logo, **Barya says** card, hero medallions, empty states) now alternate smoothly between upright smiling and head-tilted winking frames.
- **Interactive `Wave` / `Run` mode & `BaryaRunner` patrol:** Auth pages include a `Wave` / `Run` pose switcher; the Customer Dashboard, Admin Dashboard, and session loading screen feature a live 2-frame running Barya patrolling left-to-right and flipping back cleanly.

---

## [1.1.2] - 2026-12-21

### Changed
- **Cleaner customer login page:** Removed the `Admin portal` button, `simulation mode` header pill, and `pure simulation` badge from `/login` (admin access remains at `/admin/login`), and tightened vertical spacing so `/login` fits comfortably at `1280×800`.
- **Animated Barya mascot everywhere:** Added continuous float/wave/tilt, rotating dashed orbit ring, twinkling sparkles, and click-to-boop animations on auth pages, plus continuous gentle bobbing/breathing and hover wiggle on `BaryaAvatar` inside the Customer and Admin apps (honoring `prefers-reduced-motion`).
- **Tactile button hover animations:** Added spring lift/scale hover transitions, shimmer sweep on gradient CTAs, and gentle hover nudge on sidebar nav links across the app.
- **Toast positioning:** Moved desktop notifications to bottom-right so login toasts never cover the top-right `Refresh` button.

---

## [1.1.1] - 2026-12-21

### Added
- **Dev demo customer seeding (`@Profile("dev")`):** Added `DevDemoDataRunner` creating `juan` / `Juan@1234` (`KBK-1001-2026`) and `maria` / `Maria@1234` (`KBK-2002-2026`) with starter cash-ins and transfers so dashboards, history, and admin charts are populated immediately on local preview (never runs in `prod`).
- **One-click demo credential chips:** Added quick-fill dev test credential buttons on `/login` (`juan` & `maria`) and `/admin/login` (`admin` / `Admin@1234`).

---

## [1.1.0] - 2026-12-21

### Added
- **Barya mascot identity:** Original KabanKo chibi piggy-vault guardian artwork (`barya-wave.jpg` and `barya-avatar.jpg`) with interactive click-to-boop speech bubbles, floating sparkle accents, and a live sidebar **"Barya says"** widget.
- **Semantic versioning across stack:** Added version `1.1.0` to `backend/pom.xml`, `application.yml`, `GET /api/health` response (`{ status, app, version }`), `frontend/package.json`, Vite `__APP_VERSION__` injection, visible UI version pills, and this `CHANGELOG.md`.

### Changed
- **Airy mascot-driven auth redesign:** Updated Login, Register, and Admin Login pages with a soft emerald/mint/teal/warm-gold mesh backdrop, centered Barya hero banner, rounded white auth card with **Log in / Sign up** pill toggle, icon-adorned inputs, and emerald-teal gradient primary buttons.
- **Customer Portal redesign:** Frosted-white sidebar with Barya Says card, pill nav items, shareable Kaban card (`KBK-XXXX-XXXX`), gradient hero balance card with glowing Barya medallion, quick-action pill bar, and softer elevated cards across Dashboard, Cash In, Transfer, Transactions, and Security.
- **Admin Portal redesign (KabanKo colors):** Replaced dark-slate admin chrome with the matching airy emerald/mint/teal/warm-gold KabanKo palette, warm-gold **Vault Admin** badges, Barya Says admin widget, glowing hero system balance card, smooth rounded volume chart card, and cohesive rounded tables/modals.

---

## [1.0.0] - 2026-12-21

### Added
- Initial full-stack **KabanKo** banking simulation built with Spring Boot 3.4 (Java 21, Maven Wrapper), Flyway PostgreSQL/H2 schema, explicit non-Lombok OOP domain classes, stateless HS256 JWT auth with `tokenVersion` revocation, deadlock-safe `PESSIMISTIC_WRITE` transfers, `Asia/Manila` reporting, React 19 + TypeScript + Tailwind v4 Customer & Admin portals, Docker/Render/Vercel configs, and humorous presentation-ready README.
