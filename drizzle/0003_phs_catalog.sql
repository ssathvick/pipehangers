CREATE TABLE phs_catalog_changes (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  base INTEGER NOT NULL CHECK (base>=0),
  action TEXT NOT NULL CHECK (action IN ('add','edit','hide','archive','restore')),
  previous TEXT,
  proposed TEXT NOT NULL,
  submitted_by TEXT NOT NULL,
  submitted_at INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','returned','withdrawn')),
  reviewed_by TEXT,
  reviewed_at INTEGER,
  feedback TEXT,
  CHECK (status NOT IN ('approved','returned') OR (reviewed_by IS NOT NULL AND reviewed_by<>submitted_by))
);
CREATE UNIQUE INDEX phs_catalog_one_pending ON phs_catalog_changes(product_id) WHERE status='pending';
CREATE UNIQUE INDEX phs_catalog_version ON phs_catalog_changes(product_id,base) WHERE status='approved';
CREATE INDEX phs_catalog_history ON phs_catalog_changes(status,submitted_at);

