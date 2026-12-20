CREATE TABLE phs_revisions (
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
