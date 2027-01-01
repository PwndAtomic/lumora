# Lumora

**Live:** https://uselumora.pages.dev/ (Cloudflare Pages).

An independent flashcard set library with study modes, direct imports and a native Lumora 3D atlas quiz. [Anatavio](https://pwndatomic.github.io/anatavio/app/) supplies the interactive anatomical model and its original quiz engine; atlas flashcards remain in Anatavio. Use Anatavio's **Importeer in Lumora** button to transfer selected cards directly into a Lumora set.

## Features
- Create sets, paste bulk terms, import CSV/TSV/TXT/JSON, or import a shared Anatavio set link. Preview and edit imported rows before saving.
- Study flashcards, resume your position, review due cards, or practise with Learn, Write, Match, Test, Spell and Blast.
- Star and edit cards, optionally attach images, and export a full backup.
- Sign in with a username and password, or continue as a guest. No mandatory email verification or 2FA.
- Light/dark mode and responsive cards.

## Hosting and account storage
Lumora's Cloudflare Pages project `uselumora` uses a private D1 database `lumora-state` for accounts, hashed session tokens and progress. Existing GitHub Pages links continue to work and use the same verified API when you create an online account. Old device-only data can be imported into your online account. The front end caches study data locally for offline use and syncs changes while signed in.

The Cloudflare deployment uses repository secrets `CLOUDFLARE_API_TOKEN` (Pages Edit + D1 Edit) and `CLOUDFLARE_ACCOUNT_ID`, applies the idempotent D1 schema and verifies the live binding. The database is in the EU when newly provisioned. Neither credential is served to the browser. No email password reset is configured; keep your password safe.

## Data
Export regular backups for important progress. A full backup restore replaces local sets after confirmation. Large images that exceed the server payload limit remain local. The original atlas flashcards and course decks are local to Anatavio; old embedded course links offer a route back to the atlas. The 3D quiz at `#/atlas-quiz` has a Lumora-native interface, with the original Atlas engine behind the 3D viewport. Previous data is retained.

## Hosting and privacy
The Cloudflare build includes only referenced static assets and versions every script and stylesheet. Only `/api/*` invokes Pages Functions; study modes run locally in the browser. The service worker never caches account API responses. See [the audit](AUDIT.md) for recent improvements and remaining operational limits.

## Study generator
See [AI flashcards](AI.md) for local import, account drafts, optional Pages secrets, limits and provider checks.
