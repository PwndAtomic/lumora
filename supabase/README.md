# Lumora cloud account activation (Supabase)

Lumora works without an account. Device-only accounts remain available when no
backend has been connected. The cloud UI and migration logic are enabled only
after the project is configured; a local-only deployment does not claim that
progress has been sent to a server.

## Activate once
1. Open a Supabase project owned by Lumora (the free plan is suitable for initial
   use, subject to the provider's limits). Enable Email/Password sign-in in
   Authentication. Retain confirmation emails and configure production SMTP
   when welcoming public users.
2. Open the project's SQL Editor and run `supabase/schema.sql`. This creates
   the per-user `public.lumora_state` table with row-level security. No anonymous
   read or write access is granted.
3. Authentication → URL Configuration: set the Site URL and permitted
   Redirect URL to `https://pwndatomic.github.io/lumora-flash-7k2q/`. This is the
   return location for signup confirmation and password recovery links.
4. Set `window.LUMORA_AUTH.url` and `publishableKey` in `auth-config.js` to the
   project's API URL and **public publishable key** (legacy anon JWT also
   accepted). Commit the config to deploy via GitHub Pages. Never copy a service
   role key, secret key, database password or private access token into the repo.

## How account storage works
- Email/password authentication and password reset are provided by Supabase.
  Passwords are never stored in Lumora's database.
- Each authenticated user can read or update only their own row, keyed by their
  verified Supabase user UUID. A signed-in session token is required by the
  Data API and row-level policies.
- Flashcards, scheduling, study stats, course runs (`anatomyRuns`) and original
  atlas exercise progress (`atlasQuiz`) sync with a debounced authenticated save.
  Small image data is included; images beyond the per-user cloud payload budget
  remain on this device. The header indicates that explicitly.
- Local storage is an offline cache. Offline changes remain queued for sync
  when connectivity returns. A first sign-in on another device downloads the
  server state. On a new cloud account, import your current signed-in local
  account or guest progress when prompted. Old device accounts are unchanged.
- Database revision checks prevent silent stale writes. If the cloud has new
  changes, the header asks for a reload to merge; separate sets, sessions and
  fields are reconciled. Conflicting edits to exactly the same field retain
  this device's value and the original snapshots are preserved in IndexedDB
  (lumora-cloud-sync-v1). Export regular backups for important data.
- Browser accounts are not isolated from other sites served from this same
  GitHub Pages origin; for public production use prefer a dedicated custom
  domain, strict CSP, rate limits and normal Supabase security configuration.

Official implementation references: Supabase Auth password login, API keys
and Postgres row-level security:
https://supabase.com/docs/guides/auth/passwords
https://supabase.com/docs/guides/getting-started/api-keys
https://supabase.com/docs/guides/database/postgres/row-level-security
