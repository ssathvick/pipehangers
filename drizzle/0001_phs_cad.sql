CREATE TABLE phs_cad_sessions (
 device TEXT PRIMARY KEY,
 owner TEXT NOT NULL,
 project TEXT NOT NULL,
 start_rev INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 last_seen INTEGER NOT NULL DEFAULT 0,
 receipt TEXT,
 saved_rev INTEGER
);
