CREATE TABLE phs_accounts (
  owner TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  recovery TEXT NOT NULL,
  generation INTEGER NOT NULL DEFAULT 1,
  created INTEGER NOT NULL
);
CREATE TABLE phs_sessions (
  digest TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  generation INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX phs_sessions_expires ON phs_sessions(expires);
CREATE TABLE phs_auth_limits (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX phs_limits_expires ON phs_auth_limits(expires);

