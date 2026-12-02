# CampusX 2.0 — Architecture & Change Report

## 1. What Was Replaced vs. Preserved
- **Preserved Frontend UI (`public/*.html`, `styles.css`, `app.js`, `dashboard.js`, `admin.js`)**: Kept the existing fintech visual design system, responsive layouts, and multi-page structure intact.
- **Added Frontend API & WebSocket Bridge (`public/campusx-api.js`, `public/campusx-config.js`)**: Added `window.CampusXApi` and `/ws/markets` live market subscriber, wired into `index.html` and `admin.html`.
- **Rebuilt Backend (`server/src/`)**: Replaced the legacy single-file `server/src/index.js` (where `/api/trades`, `/api/wallet/deposits`, `/api/wallet/withdrawals` returned `503`) with a modular TypeScript + Express + WebSocket + `decimal.js` backend.
- **Rebuilt Supabase PostgreSQL Schema (`supabase/migrations/20261202_001_campusx2_core.sql`)**: Replaced the `shared_markets` JSON-blob prototype with a normalized 33-table relational schema with Row Level Security (RLS), integer kobo (`BIGINT`) balances, `NUMERIC(18, 6)` share quantities, and FUNAAB + 7-college seed data.

---

## 2. Backend Modules & Financial Engine
- **`src/config/env.ts`**: Zod-validated environment configuration (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PAYMENTS_MODE=sandbox|live`, `SUPER_ADMIN_EMAILS`, `PAYSTACK_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_HASH`).
- **`src/math/lmsr.ts`**: Numerically stable Logarithmic Market Scoring Rule (LMSR) using `decimal.js` (40-digit precision) and log-sum-exp normalization:
  - `lmsrCost(quantities, b)`
  - `lmsrPrices(quantities, b)`
  - `seedQuantitiesFromProbabilities(probabilities, b)`
  - `quoteBuyShares(...)` & `quoteSellShares(...)`
  - `computeAmmExposureKobo(...)`
- **`src/math/odds.ts`**: Decimal odds service (`1 / P`) with implied percentage and share price display.
- **`src/services/ledger.ts`**: Atomic double-entry `wallet_ledger` posting (`SELECT ... FOR UPDATE` row locking) and `reconcileUserWallet(...)`.
- **`src/services/risk.ts`**: Per-trade limits, 24-hour user velocity limits, per-market exposure caps, Green/Amber/Red risk snapshots, and automatic market suspension on threshold breach.
- **`src/services/payments.ts`**: Paystack HMAC-SHA512 webhook verification, Flutterwave `verif-hash` timing-safe verification, Paystack checkout init, and independent server-side transaction verification.
- **`src/services/settlement.ts`**: Idempotent **Maker-Checker** settlement (`propose-resolution` by one admin, `approve-settlement` by a *different* authorized admin) supporting `RESOLVE` (₦1/100 kobo per winning share) and `CANCEL_VOID` (full cost refund).
- **`src/middleware/auth.ts`**: Verifies Supabase JWT via `supabaseAdmin.auth.getUser(token)`, auto-syncs `profiles` and `wallets`, bootstraps `SUPER_ADMIN` from `SUPER_ADMIN_EMAILS` (only when email is verified), and enforces granular RBAC (`MANAGE_ADMINS`, `MANAGE_USERS`, `MANAGE_MARKETS`, `RESOLVE_MARKETS`, `APPROVE_SETTLEMENT`, `MANAGE_FINANCE`, `MANAGE_RISK`, `MANAGE_SPORTS`, `MANAGE_ANNOUNCEMENTS`, `VIEW_SYSTEM_HEALTH`, `VIEW_AUDIT_LOGS`).
- **`src/middleware/idempotency.ts`**: DB-backed `Idempotency-Key` middleware preventing duplicate trades, deposits, and sandbox credits.
- **`src/ws/liveMarkets.ts`**: WebSocket server on `/ws/markets` broadcasting live `MARKET_UPDATE` price/odds/volume ticks after every trade.

---

## 3. Super Admin & Role-Based Access Control
- Initial Super Admin is bootstrapped via `SUPER_ADMIN_EMAILS` in `.env` (defaults to `progjossytech@gmail.com`) once the email is confirmed in Supabase Auth.
- Super Admin (or any admin with `MANAGE_ADMINS`) can assign and revoke roles (`CEO`, `BACKEND_DEV`, `FINANCIAL_EXPERT`, `PRODUCT_MANAGER`, `PR_MANAGER`, `SPORTS_ANALYST`, and `SUPER_ADMIN` by Super Admin only) via:
  - `GET /api/admin/roles`
  - `POST /api/admin/roles/assign`
  - `POST /api/admin/roles/revoke`
- Every sensitive admin action is recorded in `public.audit_logs`.

---

## 4. API Endpoints
- `GET /api/health` — API, payments mode, and DB connectivity status
- `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/preferences`
- `GET /api/markets`, `GET /api/markets/categories`, `GET /api/markets/colleges`, `GET /api/markets/:id`, `GET /api/markets/:id/history`, `POST /api/markets/:id/quote`
- `POST /api/trades`, `GET /api/portfolio`
- `GET /api/wallet`, `POST /api/wallet/sandbox-credit`, `POST /api/wallet/deposits/init`, `POST /api/wallet/webhooks/paystack`, `POST /api/wallet/webhooks/flutterwave`, `POST /api/wallet/withdrawals`, `GET /api/wallet/reconcile`
- `GET /api/community/notifications`, `PATCH /api/community/notifications/:id/read`, `POST /api/community/notifications/read-all`, `GET/POST/DELETE /api/community/watchlist`, `GET/POST /api/community/suggestions`, `GET /api/community/announcements`
- `GET /api/admin/overview`, `GET/POST /api/admin/roles/*`, `GET/PATCH /api/admin/users/*`, `POST/PATCH /api/admin/markets/*`, `POST /api/admin/markets/:id/propose-resolution`, `POST /api/admin/markets/:id/approve-settlement`, `GET /api/admin/audit-logs`, `GET/PATCH /api/admin/suggestions/*`

---

## 5. Setup & Deployment Checklist
1. **Run Supabase Migration**: Open your Supabase SQL Editor and run `supabase/migrations/20261202_001_campusx2_core.sql`.
2. **Configure `server/.env`**: Copy `server/.env.example` to `server/.env` and fill in `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPER_ADMIN_EMAILS`.
3. **Keep `PAYMENTS_MODE=sandbox`** until Nigerian regulatory/legal approvals and live Paystack/Flutterwave keys are in place.
4. **Build & Run**:
   ```bash
   cd campus_prediction_market/server
   npm install
   npm run build
   npm test
   npm start
   ```
