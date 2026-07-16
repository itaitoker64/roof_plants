# PlantGrower

AI plant care app: identify plants from a photo, diagnose their health,
and keep them alive with care guides, watering tracking, and a journal.
Hebrew + English with full RTL support. Built with Expo (React Native)
and Supabase, gated by a RevenueCat subscription.

## Stack

- **App**: Expo SDK 57, Expo Router, TypeScript (strict), i18next, Heebo font
- **Backend**: Supabase — Postgres with RLS, Auth, private Storage, Deno Edge Functions
- **AI**: provider-agnostic LLM client (Gemini default, Anthropic alternate) in `supabase/functions/_shared/llmClient.ts`
- **Payments**: RevenueCat, mirrored server-side via webhook so entitlements are never trusted from the client

## Project layout

```
supabase/
  schema.sql                       Postgres schema + RLS + Storage policies
  functions/
    _shared/llmClient.ts           Provider-agnostic LLM client
    _shared/guard.ts               Auth + server-side subscription check + rate limit
    identify-plant/                Photo -> species identification
    diagnose-plant/                Photo -> health diagnosis (+ journal + status update)
    generate-care-guide/           Species -> cached care guide per language
    revenuecat-webhook/            Mirrors RevenueCat events into `subscriptions`
    delete-account/                Deletes Storage objects + auth user (cascades DB rows)
src/
  app/                             Expo Router routes
    (auth)/                        Welcome, sign in, sign up
    (tabs)/                        My Plants, Identify, Diagnose, Settings
    plant/[id].tsx                 Plant detail: care guide, watering, journal
    paywall.tsx                    Subscription paywall (modal)
  components/                      Shared UI kit + PlantCard
  i18n/                            i18next setup, RTL reload handling, en/he locales
  lib/                             Supabase client, Edge Function API, photos, purchases
  providers/AuthProvider.tsx       Session context + RevenueCat identity wiring
  theme/tokens.ts                  Design tokens (colors, type, spacing, radii)
```

## Setup

1. **Install**: `npm install`
2. **Supabase**: create a project, run `supabase/schema.sql` in the SQL
   editor (creates tables, RLS policies, and the private `plant-photos`
   bucket). Deploy the Edge Functions:
   ```sh
   supabase functions deploy identify-plant diagnose-plant generate-care-guide revenuecat-webhook delete-account
   ```
   Set function secrets: `LLM_PROVIDER` (`gemini` or `anthropic`),
   `LLM_MODEL`, `LLM_API_KEY`, `REVENUECAT_WEBHOOK_SECRET`.
3. **Env**: copy `.env.example` to `.env` and fill in the Supabase URL +
   anon key (RevenueCat keys optional during development).
4. **Run**: `npx expo start`. Everything except purchases works in Expo
   Go; RevenueCat needs a dev build (`npx expo run:ios` / `run:android`).
5. **RevenueCat**: create the `premium` entitlement, point the webhook at
   the deployed `revenuecat-webhook` function with the shared secret as
   a Bearer token, and add the public SDK keys to `.env`.

   To exercise paid features before wiring RevenueCat, insert a row into
   `subscriptions` for your test user with `status = 'active'` — the
   server-side gate in `guard.ts` reads that table.

## Notes / open decisions (carried from the spec review)

- **Paywall reachability**: Settings (sign out / restore / delete
  account) is intentionally outside the paywall gate so churned users
  can always manage their account.
- **Rate limits**: `guard.ts` enforces 5/min and 100/day per user; the
  client maps 429s to the localized `errors.rateLimited` /
  `errors.dailyLimitReached` strings.
- **Language switch**: `setAppLanguage()` in `src/i18n` is the only
  place the language changes — it persists the choice, flips RTL, and
  reloads the JS bundle (required for RTL to apply).
- **Care guide loading**: the plant detail screen shows a loading card
  while a missing-language guide is generated lazily.
- **Pet toxicity** is surfaced on the plant detail care guide.
- **Not yet implemented**: offline write queue (offline actions
  currently fail with a message rather than queue), image retention /
  purge policy, push notification scheduling for watering reminders
  (the `reminders` table and `next_water_at` tracking are in place),
  and Sign in with Apple / Google (email+password only so far).
