-- The SupportIQ demo team shares only these versioned workspaces.
-- A workbook is private to a room and can only be read via its submission.
CREATE TABLE phs_iq_demo_revisions (
 room TEXT NOT NULL,
 version INTEGER NOT NULL,
 updated TEXT NOT NULL,
 actor TEXT NOT NULL,
 permission TEXT NOT NULL,
 event TEXT NOT NULL,
 title TEXT NOT NULL,
 attachment TEXT,
 digest TEXT,
 file_name TEXT,
 body TEXT NOT NULL,
 PRIMARY KEY(room, version)
);
