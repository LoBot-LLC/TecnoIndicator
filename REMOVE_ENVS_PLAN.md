# Plan: Remove RESEND_API_KEY, EMAIL_FROM, CRON_SECRET & Fix Vercel Hobby Cron Limit

## Context
- Vercel Hobby plans only allow cron jobs that run **once per day**. The current `*/15 * * * *` for `/api/cron/evaluate-alerts` fails deployment with: "Hobby accounts are limited to daily cron jobs. This cron expression (*/15 * * * *) would run more than once per day."
- User requires removal of three env vars: `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET` from config/docs/code.

## Required changes

### 1. `.env.example` — remove three env var entries (lines 39-47)
Delete the `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET` lines. Keep Supabase vars.

### 2. `vercel.json` — fix cron schedule
Change `"schedule": "*/15 * * * *"` → `"schedule": "0 3 * * *"` (or any once-daily expression). Keep `maxDuration: 300`. Ensure it doesn't conflict with existing `curate-factors` at `0 2 * * *`.

### 3. `app/api/cron/evaluate-alerts/route.ts` — update comment & remove guard
- Update the comment to reflect daily schedule.
- The `CRON_SECRET` guard (`if (secret) {...}`) already becomes a no-op when the env var is absent. Can keep or remove the block. Simpler: remove the guard entirely since no secret will be configured. (Vercel cron requests are authenticated via internal headers; no need for custom secret on Hobby.)

### 4. `lib/api/handlers/alerts.ts` — email path already graceful
- `maybeSendEmail()` checks `process.env.RESEND_API_KEY` and returns `false` if missing — no code change needed. Email channel stays in schema/UI but will silently not send emails (in-app notifications still work). This matches user intent: remove env vars, keep feature otherwise.
- No need to remove channel validation or schema.

### 5. `README.md` — comprehensive updates
- **Features section**: remove "email (Resend)" mention; say "in-app notifications" only.
- **Price Threshold Alerts section**: remove Resend/CRON_SECRET references; update cron to "daily Vercel cron".
- **API endpoints table**: update `/api/cron/evaluate-alerts` description to "daily Vercel cron".
- **Environment variables table**: delete `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET` rows.
- **Tech Stack / Project structure**: remove Resend from stack if listed; no code file changes needed.
- **Setup steps**: remove step 4 (Resend/CRON_SECRET setup).

### 6. Verification
- `npx tsc --noEmit` — 0 errors
- Run all 4 test suites (correlation, forecast, language, alerts) — all pass
- `npm run build` — success
- Smoke test dev server endpoints

## Task split (4 agents max, 2 concurrent)

### Agent A — Config cleanup
- `.env.example`: remove RESEND_API_KEY, EMAIL_FROM, CRON_SECRET lines.
- `vercel.json`: change evaluate-alerts cron to `0 3 * * *` (daily). Keep maxDuration.
- `app/api/cron/evaluate-alerts/route.ts`: remove CRON_SECRET guard block; update comment to "daily".

### Agent B — Documentation cleanup
- `README.md`: all updates listed in section 5 above.

### Agent C — Integration verification (waits for A & B)
- Run `npx tsc --noEmit`
- Run all tests: `npx tsx --test src/lib/__tests__/correlation.test.mjs lib/api/handlers/__tests__/forecast.test.mjs lib/api/handlers/__tests__/language.test.mjs lib/api/handlers/__tests__/alerts.test.mjs`
- `npm run build`
- Dev server smoke tests (GET /, POST /api/alerts, GET /api/forecast, etc.)

### Agent D — Commit & push
- Commit all changes with message: "Remove RESEND_API_KEY, EMAIL_FROM, CRON_SECRET; fix Vercel Hobby cron to daily schedule"
- Push to session branch