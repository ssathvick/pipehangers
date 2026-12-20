-- An alert is part of the same immutable version as the decision that produced it.
ALTER TABLE phs_iq_demo_revisions ADD COLUMN notify_role TEXT;
ALTER TABLE phs_iq_demo_revisions ADD COLUMN notification TEXT;
CREATE INDEX phs_iq_notifications ON phs_iq_demo_revisions(notify_role,updated DESC);
CREATE TABLE phs_iq_demo_reads (
 recipient TEXT NOT NULL,
 room TEXT NOT NULL,
 version INTEGER NOT NULL,
 seen_at TEXT NOT NULL,
 PRIMARY KEY(recipient,room,version)
);
