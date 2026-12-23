# Database design (Supabase PostgreSQL)

Three tables: demo_sessions (1) -> bookings (many) -> booking_addons (many). Session/booking deletes cascade in PostgreSQL; Storage objects need explicit cleanup. Each receipt uses one private object key. Packages and add-ons are configured in code, while booking and add-on values are snapshotted at submission. No separate payment or user table for this fictional demo.

## Migration

Save as supabase/migrations/001_initial_schema.sql. Apply **once** to a fresh Supabase project using SQL Editor; if you already applied the schema, inspect existing objects and do not rerun. This proposed DDL has not been executed against the user's database. Money is stored in integer centavos (PHP 14,500 = 1450000). Downpayment is fixed 50% and rounds upward to the nearest centavo.

```sql
BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;
SET LOCAL search_path TO public, extensions;

CREATE TYPE booking_status AS ENUM (
  'pending', 'confirmed', 'completed', 'cancelled'
);
CREATE TYPE payment_method AS ENUM ('gcash', 'bank_transfer');

CREATE TABLE demo_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  CHECK (expires_at > created_at)
);

CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  demo_session_id UUID NOT NULL REFERENCES demo_sessions(id) ON DELETE CASCADE,
  request_id UUID NOT NULL DEFAULT gen_random_uuid(),
  reference_id TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  guest_email TEXT NOT NULL,
  guest_phone TEXT,
  guest_count INTEGER NOT NULL CHECK (guest_count BETWEEN 1 AND 100),
  package_key TEXT NOT NULL,
  package_name TEXT NOT NULL,
  check_in TIMESTAMPTZ NOT NULL,
  check_out TIMESTAMPTZ NOT NULL,
  base_rate_centavos INTEGER NOT NULL CHECK (base_rate_centavos BETWEEN 1 AND 100000000),
  addons_total_centavos INTEGER NOT NULL DEFAULT 0 CHECK (addons_total_centavos BETWEEN 0 AND 100000000),
  total_amount_centavos INTEGER GENERATED ALWAYS AS (base_rate_centavos + addons_total_centavos) STORED,
  downpayment_centavos INTEGER GENERATED ALWAYS AS ((base_rate_centavos + addons_total_centavos + 1) / 2) STORED,
  payment_method payment_method NOT NULL,
  receipt_object_key TEXT NOT NULL,
  status booking_status NOT NULL DEFAULT 'pending',
  special_requests TEXT,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_booking_period CHECK (check_out > check_in),
  CONSTRAINT unique_booking_reference UNIQUE (demo_session_id, reference_id),
  CONSTRAINT unique_booking_request UNIQUE (demo_session_id, request_id),
  CONSTRAINT approval_timestamp_required CHECK (
    status NOT IN ('confirmed', 'completed') OR approved_at IS NOT NULL
  ),
  CONSTRAINT no_overlapping_reservations EXCLUDE USING gist (
    demo_session_id WITH =,
    tstzrange(check_in, check_out, '[)') WITH &&
  ) WHERE (status IN ('confirmed', 'completed'))
);

CREATE TABLE booking_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  addon_key TEXT NOT NULL,
  addon_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100),
  unit_price_centavos INTEGER NOT NULL CHECK (unit_price_centavos BETWEEN 0 AND 1000000),
  line_total_centavos INTEGER GENERATED ALWAYS AS (quantity * unit_price_centavos) STORED,
  CONSTRAINT unique_booking_addon UNIQUE (booking_id, addon_key)
);

CREATE INDEX idx_demo_sessions_expiry ON demo_sessions(expires_at);
CREATE INDEX idx_bookings_session_status ON bookings(demo_session_id, status);
CREATE INDEX idx_bookings_session_checkin ON bookings(demo_session_id, check_in);
CREATE INDEX idx_bookings_session_created ON bookings(demo_session_id, created_at DESC);
CREATE INDEX idx_bookings_session_guest ON bookings(demo_session_id, guest_name);

ALTER TABLE demo_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_addons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE demo_sessions, bookings, booking_addons FROM anon, authenticated;

COMMIT;
```

## Query and consistency rules
- Server-only connection; no anon/authenticated table access. Privileged server connections must scope all queries to verified demo session.
- Derive local package time interval in Asia/Manila, store timestamps with timezone. Check overlap as half-open [check_in, check_out). Exclusion constraint is final authority for concurrent confirmations; pending rows may overlap.
- New request includes a client-generated UUID for retries; unique per session. If current request already exists, return existing booking rather than duplicate. Generate VS-YYYY-NNNN using configured prefix and local year; retry unique collisions, not infinite retries.
- Validate config-based capacity (20 included, 30 maximum), add-on limits, price and date. Derive extra guest add-on from guest_count, never trust user-entered extra guest quantity. Insert booking and add-ons atomically and derive addons_total_centavos from those lines.
- Approve only a pending row, set status and approved_at and updated_at within one transaction. Reject/explain conflict if exclusion constraint fails. Update updated_at on every mutation. Complete only after checkout; cancel only pending/confirmed. Keep past completed intervals for historical calendar/metrics.
- Verify totals, filter by session, use Manila month boundaries for analytics, zero-fill missing revenue months. The schema does not track actual money collected or refunds.
- DB cascades do not delete storage. Clean up private objects before/alongside reset or expiry, retry failed cleanup reliably. Do not delete shared sample fixtures.

## Seed strategy
In data/demo-bookings.ts create 10 fictional bookings dynamically relative to session creation; use nonoverlapping confirmed/completed hours, recent past and future dates, fictional example.invalid emails and no real contact or account numbers. Generate line items that match each snapshot total and watermarked receipts. Include historical completed stays across previous months; chart may show zero months.

| Guest | Package | Example amount PHP | Status |
|---|---|---:|---|
| Maria Santos | 22-hour | 22000 | confirmed |
| James Villanueva | overnight | 18500 | confirmed |
| Patricia Reyes | day | 14500 | pending |
| Carlo Mendoza | overnight | 19500 | completed |
| Angelica Cruz | 22-hour | 22000 | confirmed |
| Rafael Bautista | day | 15500 | cancelled |
| Nicole Garcia | overnight | 19500 | completed |
| Mark Dela Peña | 22-hour | 23000 | pending |
| Camille Flores | day | 14500 | completed |
| Miguel Ramos | 22-hour | 22000 | completed |

Seed amounts above are examples; adjust dates/statuses and addon line items coherently. Seed once per session. Reset only current demo session; create new fixtures and remove old scoped receipt files.
