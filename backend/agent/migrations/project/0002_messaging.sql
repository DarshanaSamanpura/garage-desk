-- Garage Desk — messages to and from customers. DERIVED FROM AGENT.md §5
-- (Customer contact), §11 (email over local SMTP; SMS into a stub, never sent)
-- and project Decision 69 (customer messages are agent work under seats).
--
-- A record of what was sent and received, not a queue: a send capability
-- delivers before it records. The partial unique index is what "refuses an
-- exact repeat for the same case" rests on.

CREATE TABLE IF NOT EXISTS customer_messages (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    customer_id UUID REFERENCES customers (id),
    channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
    direction TEXT NOT NULL CHECK (direction IN ('out', 'in')),
    kind TEXT NOT NULL CHECK (kind IN ('message', 'ready', 'estimate', 'reminder',
                                       'statement', 'follow_up', 'reply')),
    job_id UUID REFERENCES jobs (id),
    estimate_id UUID REFERENCES estimates (id),
    address TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    dedupe_key TEXT,
    status TEXT NOT NULL CHECK (status IN ('sent', 'stubbed', 'received')),
    -- A received reply's reading by the reply classifier (AGENT.md §7 → Models):
    -- only 'yes' lets an SMS approval be recorded (§10, enforced in the service).
    verdict TEXT CHECK (verdict IN ('yes', 'no', 'unclear')),
    actor_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customer_messages_tenant_idx ON customer_messages (tenant_id, garage, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS customer_messages_once
    ON customer_messages (tenant_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
