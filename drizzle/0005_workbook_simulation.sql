-- Isolate authenticated workbook exercises from product approvals, CAD links and client projects.
CREATE TABLE phs_sim_revisions (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  saved_at TEXT NOT NULL,
  client TEXT NOT NULL,
  title TEXT NOT NULL,
  system TEXT NOT NULL,
  tag TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0,
  design TEXT NOT NULL,
  PRIMARY KEY (owner,id,revision)
);

CREATE TABLE phs_sim_cad_sessions (
 device TEXT PRIMARY KEY,
 owner TEXT NOT NULL,
 project TEXT NOT NULL,
 start_rev INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 last_seen INTEGER NOT NULL DEFAULT 0,
 receipt TEXT,
 saved_rev INTEGER
);

CREATE TABLE phs_sim_engineering_reviews (
 id TEXT PRIMARY KEY,
 code TEXT NOT NULL,
 base INTEGER NOT NULL CHECK(base>=0),
 data TEXT NOT NULL,
 submitted_by TEXT NOT NULL,
 submitted_at INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','returned','withdrawn')),
 reviewed_by TEXT,
 reviewed_at INTEGER,
 feedback TEXT,
 suspended_by TEXT,
 suspended_at INTEGER,
 stop_reason TEXT,
 CHECK(status NOT IN ('approved','returned') OR (reviewed_by IS NOT NULL AND reviewed_by<>submitted_by)),
 CHECK(suspended_at IS NULL OR (status='approved' AND suspended_by IS NOT NULL AND stop_reason IS NOT NULL))
);
CREATE UNIQUE INDEX phs_sim_engineering_pending ON phs_sim_engineering_reviews(code) WHERE status='pending';
CREATE UNIQUE INDEX phs_sim_engineering_revision ON phs_sim_engineering_reviews(code,base) WHERE status='approved';
CREATE INDEX phs_sim_engineering_history ON phs_sim_engineering_reviews(code,submitted_at);

