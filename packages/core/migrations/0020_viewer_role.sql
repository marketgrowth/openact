-- The viewer role. A viewer sees the company's work, and never changes it. See docs/permissions.md.
-- SQLite cannot change a CHECK, so both tables are made again with the new role. Every row stays as it is.
CREATE TABLE company_members_next (
  company_id TEXT NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'viewer', 'guest')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (company_id, user_id)
);
INSERT INTO company_members_next (company_id, user_id, role, created_at)
  SELECT company_id, user_id, role, created_at FROM company_members;
DROP TABLE company_members;
ALTER TABLE company_members_next RENAME TO company_members;
CREATE INDEX idx_company_members_user ON company_members (user_id);

CREATE TABLE company_invitations_next (
  id           TEXT PRIMARY KEY,
  company_id   TEXT NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  email        TEXT NOT NULL COLLATE NOCASE,
  role         TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  level        TEXT NOT NULL DEFAULT 'company' CHECK (level IN ('site', 'company', 'workspace')),
  workspace_id TEXT REFERENCES workspaces (id) ON DELETE CASCADE, -- Null means the default workspace.
  invited_by   TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  UNIQUE (company_id, email)
);
INSERT INTO company_invitations_next (id, company_id, email, role, level, workspace_id, invited_by, created_at, expires_at)
  SELECT id, company_id, email, role, level, workspace_id, invited_by, created_at, expires_at FROM company_invitations;
DROP TABLE company_invitations;
ALTER TABLE company_invitations_next RENAME TO company_invitations;
CREATE INDEX idx_company_invitations_email ON company_invitations (email);
