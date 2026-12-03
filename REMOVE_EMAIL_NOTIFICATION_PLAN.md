# Plan: Remove Email Notification & Fix "Failed to create alert" Error

## Context
- User reports "Failed to create alert" when creating an alert with "In-app" notification
- Need to remove "Email" option from "Notify via" dropdown
- Need to find and fix root cause of "Failed to create alert" error
- Environment variables NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are configured in Vercel

## Root Cause Analysis
Based on code review:
1. **UI Issue**: The "Notify via" dropdown in `AlertsPanel.tsx` includes "email" option (lines 300-302)
2. **Backend Issue**: `createAlert()` function (line 135-146 in alerts.ts) validates email when channel="email" (line 103), but the error "Failed to create alert" (line 35 in route.ts) suggests:
   - Either validation fails with different error message
   - Or Supabase insert fails (most likely)
3. **Root Cause**: The `price_alerts` and `alert_events` tables likely don't exist in the user's Supabase database, or RLS policies block inserts. The schema.sql file exists in the repo but the user needs to run it in Supabase SQL Editor.

## Tasks

### Agent A - UI & Backend Fixes
1. **Remove Email option from UI**:
   - `src/components/AlertsPanel.tsx`: Remove "email" option from channel dropdown (line 301)
   - Remove email input conditional block (lines 305-324)
   - Update form validation (line 86-88) to remove email validation
   - Update AlertRow component (line 447) to remove email display
   - Update types in `src/hook/useAlerts.ts` (line 29) - change `AlertChannel` to only "in_app"
   - Update `lib/api/handlers/alerts.ts` (line 8) - change `ALERT_CHANNELS` to only "in_app"
   - Update `validateAlertInput` (line 103-104) - remove email validation logic
   - Update `maybeSendEmail` (line 242) - remove email check

2. **Improve error handling**:
   - In `lib/api/handlers/alerts.ts` (line 144): Change `throw new Error(error.message)` to throw more descriptive error
   - In `app/api/alerts/route.ts` (line 35): Improve error message from generic "Failed to create alert" to more specific message

3. **Verify schema.sql**:
   - Confirm `supabase/schema.sql` exists and is correct (it is - lines 14-30 create tables with proper schema)

### Implementation Plan
1. Remove "email" option from AlertsPanel.tsx dropdown and email input block
2. Update useAlerts.ts to remove email channel support
3. Update alerts.ts to remove email validation and email handling
4. Improve error messages in createAlert and route handlers
5. Verify schema.sql exists and is correct

### Constraints
- Do not modify schema.sql unless absolutely necessary (it already exists and is correct)
- Do not add email functionality - remove it completely
- Keep Supabase client initialization unchanged (already works per user)
- Keep error handling graceful (already implemented)

### Expected Outcome
- "Email" option disappears from dropdown
- "Email" input field disappears
- "Create alert" button works without "Failed to create alert" error when using "In-app" channel
- All tests pass
- Typecheck passes
- Build succeeds

## Final Deliverable
Updated codebase with:
- No "email" option in Notify via dropdown
- Graceful error handling for alert creation
- All tests pass
- Typecheck passes
- Build succeeds
- README.md updated (Agent B)
</think>
<tool_call>
<function=subagent>
<parameter=agent>
general