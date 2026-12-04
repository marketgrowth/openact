-- The name that a partner shows for its product, set by the partner's owners and admins. See docs/partners.md.
-- It belongs to the partner company, so every host of that partner shows it. Null: use the name on the host, then the company name.
ALTER TABLE partners ADD COLUMN product_name TEXT;
