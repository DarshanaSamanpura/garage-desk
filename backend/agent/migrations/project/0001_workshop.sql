-- Garage Desk — the workshop: garages, customers, vehicles, bookings, jobs and
-- estimates, plus the parts side (stock, reservations, suppliers, purchase
-- orders). DERIVED FROM AGENT.md §5 and §9.
--
-- Every business row carries tenant_id (the company) and, except suppliers,
-- garage (the workshop). Services filter on both: tenant_id by equality with the
-- caller's tenant, garage through the caller's row restrictions (§10). A
-- restriction names the column "garage", so no table joined in a filtered query
-- may have a column of that name in scope.

CREATE TABLE IF NOT EXISTS garages (
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL CHECK (garage ~ '^[a-z][a-z0-9_]*$'),
    name TEXT NOT NULL,
    PRIMARY KEY (tenant_id, garage)
);

CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    name TEXT NOT NULL CHECK (btrim(name) <> ''),
    phone TEXT,
    email TEXT,
    address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (tenant_id, garage) REFERENCES garages (tenant_id, garage)
);
CREATE INDEX IF NOT EXISTS customers_tenant_idx ON customers (tenant_id, garage);

CREATE TABLE IF NOT EXISTS vehicles (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    customer_id UUID NOT NULL REFERENCES customers (id),
    registration TEXT NOT NULL CHECK (btrim(registration) <> ''),
    make TEXT NOT NULL,
    model TEXT NOT NULL,
    year INTEGER,
    mileage_km INTEGER CHECK (mileage_km >= 0),
    next_service_on DATE,
    next_service_km INTEGER CHECK (next_service_km >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, registration)
);
CREATE INDEX IF NOT EXISTS vehicles_tenant_idx ON vehicles (tenant_id, garage);

CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    customer_id UUID NOT NULL REFERENCES customers (id),
    vehicle_id UUID NOT NULL REFERENCES vehicles (id),
    due_at TIMESTAMPTZ NOT NULL,
    complaint TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'checked_in', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bookings_tenant_idx ON bookings (tenant_id, garage, due_at);

-- open → in_progress (assigned) → completed → closed. Invoicing (Major Task 2)
-- adds its own rule before closing.
CREATE TABLE IF NOT EXISTS jobs (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    booking_id UUID REFERENCES bookings (id),
    customer_id UUID NOT NULL REFERENCES customers (id),
    vehicle_id UUID NOT NULL REFERENCES vehicles (id),
    complaint TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'in_progress', 'completed', 'closed')),
    assigned_to TEXT,
    mileage_in_km INTEGER CHECK (mileage_in_km >= 0),
    opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS jobs_tenant_idx ON jobs (tenant_id, garage, status);

-- Prices live on estimates, never on job lines: a mechanic reads the job card.
CREATE TABLE IF NOT EXISTS estimates (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    job_id UUID NOT NULL REFERENCES jobs (id),
    kind TEXT NOT NULL CHECK (kind IN ('initial', 'supplementary')),
    description TEXT NOT NULL CHECK (btrim(description) <> ''),
    amount NUMERIC(12, 2) CHECK (amount >= 0),
    discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (discount_pct >= 0 AND discount_pct <= 100),
    status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'awaiting_customer', 'approved', 'declined')),
    approval_source TEXT CHECK (approval_source IN ('sms', 'advisor')),
    decided_at TIMESTAMPTZ,
    raised_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS estimates_job_idx ON estimates (job_id);

CREATE TABLE IF NOT EXISTS job_lines (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    job_id UUID NOT NULL REFERENCES jobs (id),
    estimate_id UUID REFERENCES estimates (id),
    kind TEXT NOT NULL CHECK (kind IN ('labour', 'part', 'note')),
    description TEXT NOT NULL CHECK (btrim(description) <> ''),
    quantity NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
    recorded_by TEXT NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS job_lines_job_idx ON job_lines (job_id);

-- ── Parts ────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    name TEXT NOT NULL CHECK (btrim(name) <> ''),
    email TEXT,
    terms TEXT NOT NULL DEFAULT '',
    UNIQUE (tenant_id, name)
);

CREATE TABLE IF NOT EXISTS stock_items (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    part_no TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    on_hand NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
    reserved NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (reserved >= 0),
    reorder_level NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
    cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    sell_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (sell_price >= 0),
    preferred_supplier_id UUID REFERENCES suppliers (id),
    UNIQUE (tenant_id, garage, part_no),
    FOREIGN KEY (tenant_id, garage) REFERENCES garages (tenant_id, garage)
);

-- A part a job needs: reserved from stock when there is enough, otherwise
-- waiting on a purchase order.
CREATE TABLE IF NOT EXISTS part_requests (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    job_id UUID NOT NULL REFERENCES jobs (id),
    stock_item_id UUID NOT NULL REFERENCES stock_items (id),
    quantity NUMERIC(10, 2) NOT NULL CHECK (quantity > 0),
    status TEXT NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested', 'reserved', 'on_order', 'issued', 'cancelled')),
    requested_by TEXT NOT NULL,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS part_requests_tenant_idx ON part_requests (tenant_id, garage, status);

CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    supplier_id UUID NOT NULL REFERENCES suppliers (id),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'received', 'cancelled')),
    total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    created_by TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    sent_at TIMESTAMPTZ,
    received_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS purchase_orders_tenant_idx ON purchase_orders (tenant_id, garage, status);

CREATE TABLE IF NOT EXISTS purchase_order_lines (
    id UUID PRIMARY KEY,
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders (id),
    stock_item_id UUID NOT NULL REFERENCES stock_items (id),
    part_request_id UUID REFERENCES part_requests (id),
    quantity NUMERIC(10, 2) NOT NULL CHECK (quantity > 0),
    cost_price NUMERIC(12, 2) NOT NULL CHECK (cost_price >= 0)
);
