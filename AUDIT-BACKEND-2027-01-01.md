# Lumora backend, sync and hosting audit — 2027-01-01

## Scope and corrected findings

| Severity | Finding | Correction |
|---|---|---|
| High | Progress requests authenticated before a potentially slow upload could write after a password change or logout revoked the session. | D1 read and CAS write recheck the same session token and expiry in the actual statement. |
| High | Registration and its first session were separate writes; an interrupted signup could leave an account created without returning a session. | Atomic D1 batch, duplicate username handling, and session tied to the new account ID. |
| High | Existing-account sign-in silently used cloud state instead of importing local/guest sets, while reload could propose unrelated guest data. | Explicit migration prompt before merging a local account, no migration on normal cloud reload; retain unique IDs, sessions, the stronger scheduling evidence, and cloud values on same-field conflicts. Keep local/guest originals and IndexedDB recovery snapshot. |
| High | A corrupt local or remote state could be mistaken for empty data, allowing sync to overwrite the other copy. | Guard both ends of sync; refuse invalid data and preserve it. Check state shape, card/set IDs and titles, card text, and nonnegative daily counts. Existing optional metadata is preserved. |
| Medium | An absent or inaccurate Content-Length bypassed the request body size ceiling until after complete buffering. | Bound streamed request bytes; reject non-JSON, invalid UTF-8/JSON and oversized payloads. |
| Medium | Slow transfers, rate limits and invalid data produced ambiguous sync errors. | 60-second state-upload window, Retry-After response, distinct invalid/size/auth/conflict handling; retry transient failures only. |
| Medium | Sync metadata was replaced entirely, dropping migration history. | Preserve metadata, including recent per-account/device migration fingerprints, across uploads. |
| Medium | New service-worker activation immediately deleted every prior shell, and could cache incomplete releases. | Keep one previous release, prefer its exact versioned assets, refuse incomplete current core-shell preloads, and do not hide real 404s behind stale pages. |
| Medium | Cloudflare deployment secrets were inherited by every CI step. | Narrow environment exposure to the provisioning, schema and deploy steps. Retain the existing project, immutable release URL versions, and all public SEO checks. |
| Low | Crawl/ownership metadata had generic cache policy. | Explicit no-cache for sitemap, robots and ownership file; SW never intercepts these or API calls. |

## Storage and session design

The private D1 binding uses idempotent schema creation, foreign keys, unique case-insensitive usernames, immutable account IDs and indexed expiry/rate-limit buckets. No migration or destructive SQL is needed for this audit. Login uses HTTPS, salted browser PBKDF2-SHA256 (600,000 iterations), server-side hashing of verifiers, 256-bit bearer tokens stored hashed, and a private HMAC installation key for dummy salts and rate identifiers. Password changes require current-password proof and revoke other sessions atomically; the current session and study data stay intact. API responses are no-store, exact allowed origins only, and diagnostics expose fixed operation/error codes rather than secrets or account data.

The client maintains an offline account-specific localStorage cache; D1 progress is compare-and-swap revisioned, with three-way reconciliation and IndexedDB recovery snapshots before conflict merges. The UI prompts to reload if another device or tab wins. Same-field conflicts are intentionally resolved conservatively; independent records survive, compatible runs preserve the furthest position, overlapping daily counts use a conservative maximum when no common baseline exists. Explicit guest migration is not account takeover: it imports only when the person approves, and preserves both the original device data and existing cloud progress. No forced registration.

Payload budgets are 1.55 MB client, 1.65 MB API, 1.75 MB D1 constraint. Large images stay local with a visible sync-status notice; too-large text data is not uploaded and is not deleted. D1 quotas and account-rate limits still impose operational constraints. Local-session tokens remain in same-origin browser storage; never use untrusted scripts or share a browser profile for sensitive study data. Offline logout cannot revoke a remote token until a network request is possible, and sessions expire after 90 days. Account recovery is not available because simple username/password accounts intentionally have no mandatory email. A lost password without another valid session remains unrecoverable. These are explicit remaining tradeoffs, not completed features.

## Hosting and discoverability

Cloudflare Pages remains the canonical site at https://uselumora.pages.dev/. Existing SEO sitemap (32 canonical public URLs), real static 404, crawlable study guides and byte-exact Google ownership file remain in the deployment. CI checks the live D1 binding and schema, deterministic crypto primitives, exact Google ownership bytes, and all published canonical pages. It never creates or modifies a real account during health verification. Backend source reviewed without manual account/UI tests, as requested.

## Remaining operational checks

Track actual D1 quotas and failures over time; consider device/session management, account recovery if requested, and chunked cloud media storage if the present per-account limit becomes a problem. The documented conflict rules are conservative rather than an operation-log CRDT. Cross-device deletion and simultaneous edits to the exact same card cannot be guaranteed to preserve both intentions. No manual account creation, sign-in or password change was performed for this audit.
