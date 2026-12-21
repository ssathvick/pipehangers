ALTER TABLE phs_accounts ADD COLUMN verified_at INTEGER;
CREATE TABLE phs_email_actions (
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,
  owner TEXT,
  generation INTEGER,
  challenge TEXT NOT NULL,
  digest TEXT NOT NULL,
  issued INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (email, purpose)
);
CREATE INDEX phs_email_expiry ON phs_email_actions(expires);
