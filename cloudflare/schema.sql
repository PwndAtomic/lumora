-- Lumora's private account and progress database. Safe to re-run.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS accounts (
 id TEXT PRIMARY KEY,
 username TEXT NOT NULL UNIQUE COLLATE NOCASE,
 salt TEXT NOT NULL,
 verifier_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS progress (
 user_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 state TEXT NOT NULL CHECK(length(CAST(state AS BLOB)) <= 1750000),
 revision INTEGER NOT NULL CHECK(revision>0),
 updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_limits (
 key TEXT PRIMARY KEY,
 bucket INTEGER NOT NULL,
 count INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_limits_bucket ON auth_limits(bucket);

-- Private installation secret is generated using Workers Web Crypto on first use.
-- No credentials are committed or printed.
CREATE TABLE IF NOT EXISTS auth_settings (
 key TEXT PRIMARY KEY,
 value TEXT NOT NULL CHECK(length(value)=64)
);

-- Unlisted, revocable content snapshots. No account data or review progress.
CREATE TABLE IF NOT EXISTS shared_folders (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 snapshot TEXT NOT NULL CHECK(length(CAST(snapshot AS BLOB)) <= 1550000),
 content_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 UNIQUE(user_id,content_hash)
);
CREATE INDEX IF NOT EXISTS shared_folders_owner_idx ON shared_folders(user_id);

CREATE TABLE IF NOT EXISTS ai_meter (
 k TEXT PRIMARY KEY, used INTEGER NOT NULL, expires INTEGER NOT NULL, owner TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_expiry ON ai_meter(expires);
CREATE TABLE IF NOT EXISTS ai_draft (
 user_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 rev INTEGER NOT NULL, data TEXT NOT NULL CHECK(length(CAST(data AS BLOB))<=900000)
);
