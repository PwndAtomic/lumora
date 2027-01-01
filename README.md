# Lumora

![Lumora](logo.svg)

A modern, minimalist flashcard study app inspired by Quizlet. Zero dependencies, runs fully in the browser, data is stored locally.

**Live:** https://uselumora.pages.dev/ (Cloudflare Pages). The GitHub Pages version remains available for existing links and local study data.

## Features
- Create, edit, duplicate, delete, import and export sets (JSON)
- Bulk import (term, tab or semicolon, definition)
- Flashcards with 3D flip, shuffle, swap sides, text-to-speech
- Spaced repetition review (Again / Hard / Good / Easy, SM-2 style)
- Learn (multiple choice with retries), Write, Match (timed) and Test modes
- Star cards and study starred only
- Streaks, daily stats, weekly chart, mastery progress
- Dark mode, rounded UI, animations, confetti, keyboard shortcuts, responsive, installable (PWA manifest)

## Run locally
Open `index.html` in a browser.

## Backup and offline
Export individual sets or use Backup on the home page to include all sets and study statistics. Importing a full backup replaces local data after confirmation. The app caches its shell after a successful online visit. Account sign-in requires an internet connection and does not synchronise cards.

## Optional email login
Create a Supabase project and enable email magic links. In `auth-config.js`, provide its HTTPS project URL and public publishable key or legacy anon key. Never commit a secret or service-role key. Set the Supabase Site URL and permitted redirect URL to `https://pwndatomic.github.io/lumora/`. The public configuration intentionally ships empty. Login stays disabled until configured. The account feature does not upload, sync or protect the local flashcards. Configure SMTP and check provider limits before expecting public traffic.

## Data
Sets and history are held in browser localStorage. Browsers can clear local storage, so keep backups. Import validates JSON before changing the collection and preserves scheduling fields on set import.

## Anatomy integration
Open `#/anatomy` for the integrated anatomy course: chapter decks, easy/hard study modes, flashcards and multiple-choice quizzes. Lumora saves the session and study statistics locally. Anatavio hosts only the interactive full-detail 3D viewport in an iframe; a card's answer can open the corresponding model directly in the atlas. The bundled public course data allows text practice when the atlas is unavailable, and the live atlas supplies updated model mappings and course cards.

## Cloudflare accounts
Lumora uses its existing Cloudflare Pages project `uselumora` and a private D1 database `lumora-state` for usernames, secure password verifiers, sessions and study progress. Registration, sign-in and sign-out require no email or external account provider. The database and API are not a separate public site. The Cloudflare deploy provisions the D1 database using repository secrets `CLOUDFLARE_API_TOKEN` (Pages Edit + D1 Edit) and `CLOUDFLARE_ACCOUNT_ID`, applies the idempotent schema and verifies the live binding. The database is in the EU when newly provisioned. Old local accounts and data remain on their original browser and can be imported into an online account. No email password reset is configured; keep your password safe.
