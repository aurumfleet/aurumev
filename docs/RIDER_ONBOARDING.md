# Rider Onboarding & Staff Review — Architecture and Operations Guide

This document describes the standalone rider onboarding feature added without modifying existing website pages, shared navigation/footer components, or global styles.

---

## Routes Added

### Public Standalone Pages
- **`/rider-onboarding`** ([page.tsx](file:///c:/Users/digital/Desktop/Aurum%20Fleet%20Website%20Files/src/app/rider-onboarding/page.tsx))
  - Isolated liquid-glass onboarding flow using page-scoped styling (`src/app/rider-onboarding/onboarding.module.css`) and the existing AF emblem (`/images/aurum-emblem.png`) locally in its standalone header.
  - Captures Rider Profile (`fullName`, `phone`, optional `email`, `city`, optional `deliveryPlatform`), KYC uploads (`drivingLicence` required; `panCard` and `addressProof` optional; Aadhaar is **never** requested), active DB rental plan preference (no invented prices), and Privacy Policy consent.
  - Includes a built-in secure status-check tab and returns a one-time `reference` (`AR-...`) + `accessToken`.
- **`/rider-application-status`** ([page.tsx](file:///c:/Users/digital/Desktop/Aurum%20Fleet%20Website%20Files/src/app/rider-application-status/page.tsx))
  - Dedicated standalone status lookup page verifying `reference` + `accessToken` via `POST` body (never query strings). Internal staff notes are never returned to riders.

### Staff-Only Review Route
- **`/admin/rider-applications`** ([page.tsx](file:///c:/Users/digital/Desktop/Aurum%20Fleet%20Website%20Files/src/app/admin/rider-applications/page.tsx))
  - Enforces staff role access in both `src/middleware.ts` and the Server Component cookie session check.
  - Allows authorised staff to filter/search applications, update statuses (`pending_review`, `under_review`, `needs_update`, `approved`, `declined`), record private internal review notes, and view KYC files via authenticated protected API routes.

### API Endpoints
- `POST /api/otp/generate` — Integrated from `github.com/sauravhathi/otp-service`. Supports `numeric`, `alphanumeric`, and `alphabet` OTP types with CSPRNG generation (`crypto.randomInt`), SHA-256 HMAC storage, spam keyword blocklist (`otp_blocklist`), `ALLOWED_DOMAINS`, and max attempt limits (`3` active requests). Delivers via remote `OTP_SERVICE_URL`, configured SMTP/Gmail (`SMTP_*` / `GMAIL_*`), Resend (`EMAIL_PROVIDER=resend`), or local sandbox test mode on `localhost`.
- `POST /api/otp/verify` — Validates single-use OTP against active `email_otps` record with timing-safe hash check, max failed attempt lockout (`5`), and returns a 20-minute single-use `verificationToken` stored hashed in `email_otp_verifications`.
- `POST /api/rider-applications` — Validates multipart payload (and optional `emailVerificationToken` for `email_verified_at`), verifies file MIME & magic bytes (`%PDF-`, PNG, JPEG <= 5 MB each), stores files in private disk storage, hashes `accessToken` with SHA-256, writes `rider_applications` + `audit_logs` (`rider_application_submitted`).
- `POST /api/rider-application-status` — Verifies `reference` + constant-time token hash comparison; returns public-safe status fields with `Cache-Control: no-store`.
- `GET /api/admin/rider-applications` — Staff-only list of applications (omits filesystem paths and token hashes).
- `PATCH /api/admin/rider-applications/[id]` — Staff-only status & internal note update; writes `rider_application_reviewed` to `audit_logs`.
- `GET /api/admin/rider-applications/[id]/documents/[type]` — Staff-only authenticated document stream with path traversal checks, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, and `rider_document_viewed` audit logging.

---

## Database Setup & Migration

Migration file: **`db/migrations/0003_rider_applications.sql`**
- Creates `rider_applications` table referencing `rental_plans(id)` and `profiles(id)`, plus `ALTER TABLE rider_applications ENABLE ROW LEVEL SECURITY`.
- Automatically applied on first DB query via `runMigrations()` in `src/lib/db.ts`, or manually via:
  ```bash
  npm run db:migrate
  ```

---

## Required Environment & Private Storage Configuration

1. **`AUTH_SECRET`** (minimum 16 characters, non-default) — required for signing and verifying staff JWT sessions (`aurum_session` cookie / `Bearer` token).
2. **`DATABASE_URL`** — PostgreSQL connection string for production deployments (falls back to local PGlite `./data/aurum-pgdata` in local dev).
3. **`RIDER_DOCUMENTS_DIR` or `LOCAL_STORAGE_DIR`** — private filesystem directory outside `public/` (defaults to `./storage/private`). Startup/upload validation rejects any path inside `public/`.

---

## Production Limitations of Local Disk Storage

The current document handler (`src/lib/rider-applications.ts`) writes uploaded KYC files to local filesystem storage (`RIDER_DOCUMENTS_DIR` / `LOCAL_STORAGE_DIR`).

**Important production caveats:**
- On **ephemeral or serverless platforms** (such as Vercel Functions, AWS Lambda, or multi-instance auto-scaling containers without a shared persistent volume), local disk writes do **not** persist across deployments, cold starts, or separate instances.
- For production multi-instance / serverless deployment, replace or back `saveRiderDocument` and `resolveStoredDocumentPath` with a private object storage bucket (e.g. **private S3 / R2 / Supabase Storage bucket** accessed exclusively with server-side credentials and streamed via `/api/admin/rider-applications/[id]/documents/[type]`, never public URLs).
- Additionally, `src/middleware.ts` holds rate-limit counters in per-process memory; distributed deployments should front `/api/rider-applications` and `/api/rider-application-status` with Redis/WAF rate limiting.

---

## Explicitly Out of Scope

This onboarding module does **not** include SMS OTP verification, NACH/eNACH/AutoPay mandates, payment collection, automatic debits, or e-signature integrations. Email OTP verification uses the integrated `sauravhathi/otp-service` routes (`/api/otp/generate` and `/api/otp/verify`).
