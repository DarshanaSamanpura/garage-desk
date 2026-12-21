-- Garage Desk — proving a person controls their email before they join the company
-- that invited them. DERIVED FROM AGENT.md §10 → Roles and groups (Tenancy: multi;
-- an emailed verification link through the local SMTP server) and
-- CRADLE-DECISIONS.md #53 (the project verifies; Cradle asks through a seam).
--
-- Only a hash of each link's token is stored, so the table cannot be used to verify
-- anyone. A link works once, within its expiry.

CREATE TABLE IF NOT EXISTS email_verifications (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    email TEXT NOT NULL CHECK (email = lower(btrim(email))),
    token_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    verified_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS email_verifications_user_idx ON email_verifications (user_id, email);
