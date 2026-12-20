-- Training bookmarks are personal, independent of shared enquiry revisions and decisions.
CREATE TABLE phs_iq_demo_tours (
  room TEXT NOT NULL,
  recipient TEXT NOT NULL,
  permission TEXT NOT NULL,
  job TEXT NOT NULL CHECK (job IN ('22925','23495','23924')),
  mode TEXT NOT NULL CHECK (mode IN ('mine','team')),
  id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','paused','finished')),
  revision INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (room, recipient, permission, job, mode)
);
