-- Additive migration. Does not alter design_preferences or any commerce records.
CREATE TABLE IF NOT EXISTS storefront_launch_interest (
  email TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  consent_version TEXT NOT NULL,
  consent_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_verification' CHECK(status = 'pending_verification')
);
CREATE INDEX IF NOT EXISTS storefront_interest_expiry ON storefront_launch_interest(expires_at);
CREATE TABLE IF NOT EXISTS storefront_interest_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL REFERENCES storefront_launch_interest(email) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS storefront_interest_token_email ON storefront_interest_tokens(email);
CREATE TABLE IF NOT EXISTS storefront_interest_rate (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
