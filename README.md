# Lumora

**Live:** https://uselumora.pages.dev/ (Cloudflare Pages).

A simple independent flashcard set library: create, import, edit, share and study sets.
The interactive anatomy atlas and its original quizzes and flashcards remain in [Anatavio](https://pwndatomic.github.io/anatavio/app/). Use Anatavio's **Importeer in Lumora** button to create a text flashcard set in Lumora; JSON import also works.

## Features
- Create sets and import/export JSON, or import a shared set link.
- Study flashcards, resume your position, or review due cards using spaced repetition.
- Star and edit cards, optionally attach images, and export a full backup.
- Sign in with a username and password, or continue as a guest. No mandatory email verification or 2FA.
- Light/dark mode and responsive cards.

## Hosting and account storage
Lumora's Cloudflare Pages project `uselumora` uses a private D1 database `lumora-state` for accounts, hashed session tokens and progress. Existing GitHub Pages links continue to work and use the same verified API when you create an online account. Old device-only data can be imported into your online account. The front end caches study data locally for offline use and syncs changes while signed in.

The Cloudflare deployment uses repository secrets `CLOUDFLARE_API_TOKEN` (Pages Edit + D1 Edit) and `CLOUDFLARE_ACCOUNT_ID`, applies the idempotent D1 schema and verifies the live binding. The database is in the EU when newly provisioned. Neither credential is served to the browser. No email password reset is configured; keep your password safe.

## Data
Export regular backups for important progress. A full backup restore replaces local sets after confirmation. Large images that exceed the server payload limit remain local. The old embedded anatomy routes display a link to the local Anatavio study mode; previous saved data is retained.
