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
