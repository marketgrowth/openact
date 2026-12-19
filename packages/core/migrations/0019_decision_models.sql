-- Decision models. A company can now hold a Cloudflare key for Clef, next to its TypeSafe key for Jev.
-- See docs/decision-models.md.

-- SQLite cannot change a CHECK, so the table is made again with the new service and an account id.
-- account_id holds the company's own Cloudflare account, which Clef needs with the key. It is not a row in this
-- database, so it has no foreign key. A company with no key leaves both columns out and runs on the site's account.
CREATE TABLE company_keys_next (
  company_id  TEXT NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  service     TEXT NOT NULL CHECK (service IN ('typesafe', 'cloudflare')),
  key_cipher  TEXT NOT NULL,
  key_hint    TEXT NOT NULL,
  account_id  TEXT,
  updated_by  TEXT REFERENCES users (id) ON DELETE SET NULL,
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (company_id, service)
);
INSERT INTO company_keys_next (company_id, service, key_cipher, key_hint, account_id, updated_by, updated_at)
  SELECT company_id, service, key_cipher, key_hint, NULL, updated_by, updated_at FROM company_keys;
DROP TABLE company_keys;
ALTER TABLE company_keys_next RENAME TO company_keys;

-- The decision model that a company chose. Null in both columns means: use the site's choice, then the deploy default.
ALTER TABLE companies ADD COLUMN decision_provider TEXT;
ALTER TABLE companies ADD COLUMN decision_model TEXT;
