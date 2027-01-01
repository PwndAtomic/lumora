# Lumora audit and improvement log – January 2027

## Study workflow & interface
- One independent set library, with flashcards, spaced repetition, Learn, Write, Match, Test, Spell and Blast retained. The interactive 3D atlas quiz has its own focused Lumora interface; Anatavio supplies the actual model and native quiz logic.
- Consistent light/dark palette, typography, spacing, focus states, accessible favorites, restrained animation and responsive study controls. Long prompts and answers are contained without placing the next/grade actions off-screen.
- Existing study progress and user sets are preserved. Duplicate, edit, export, backup and sharing remain available without crowding the default view.

## Set creation and import
- Direct Anatavio set transfer, JSON backup restore, CSV/TSV/TXT/JSON and pasted text with row validation, duplicates, quoted multiline fields, drag/drop and editable preview.
- Fixes for single-element selector mistakes that broke the home and set views, transactional set creation/edit/import, image drafts and preservation of IDs, scheduling, folders, language and resume position.
- Import/share paths are browser-based and do not require a separate API.

## Cloud accounts and data
- Cloudflare Pages Functions + private EU D1 database and username/password sessions. Password proof is derived using PBKDF2; the API stores only a hash of the proof and random session tokens are stored as hashes.
- All sets, review state and atlas quiz progress use the authenticated user's own server row. Fixed the client and server TextEncoder errors. Added expected-user checks for multiple browser tabs, revision checks, bounded retry, fail-closed authentication rate counters and secret-keyed dummy salts.
- Guest/device-only accounts remain available; online accounts can import their previous local data. There is intentionally no email verification or password-recovery service. Offline sign-out clears the local token; a server session that cannot be contacted expires normally.
- The API returns no-store responses; the service worker excludes all API and Authorization-bearing requests. Oversized images remain local; routine server snapshots are bounded below D1's row limit. Conflicting edits to the same field retain one local value and recovery snapshots.

## Hosting and discoverability
- Existing Cloudflare Pages project: https://uselumora.pages.dev/. Only /api/* invokes Pages Functions. Static quiz logic runs in the browser; the anatomical models are supplied by Anatavio rather than duplicated.
- Deployment builds only referenced static assets, uses a fixed Wrangler release, versions all local scripts/styles and preserves sequential production deployment. Unused legacy iframe assets remain in Git history/source, not in the Cloudflare bundle.
- Versioned offline shell, safe navigation fallback, no caching of private API data, no remote font dependency, canonical address, public sitemap and robots policy, restrictive content-security policy.
- Existing GitHub Pages links continue to function as a compatibility path and can migrate device-only data to the same account. Prefer the dedicated Cloudflare origin for privacy and production.

## Verification and limits
- Cloudflare deployment checks the live D1 binding, cryptographic primitives and account schema without creating user accounts. The Anatavio build is published through its existing GitHub Actions workflow.
- No manual browser or device tests were run at the owner's request. Source syntax and deployment checks are not a guarantee of every user interaction.
- Free Cloudflare resource quotas still apply; large images and complex concurrent edits have limits. Account recovery is not available without adding a recovery mechanism.
