-- Who owns a job at the front desk, and when the car was promised (AGENT.md §5,
-- Decision 82): the advisor is whoever checked the car in (always a person —
-- no agent holds job:check_in); the promise is optional and can be changed.

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS advisor_id TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS promised_at TIMESTAMPTZ;
