CREATE TABLE phs_engineering_reviews (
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
CREATE UNIQUE INDEX phs_engineering_pending ON phs_engineering_reviews(code) WHERE status='pending';
CREATE UNIQUE INDEX phs_engineering_revision ON phs_engineering_reviews(code,base) WHERE status='approved';
CREATE INDEX phs_engineering_history ON phs_engineering_reviews(code,submitted_at);
