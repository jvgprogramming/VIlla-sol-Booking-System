CREATE TABLE public.booking_activity (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('request','withdraw','decline','accept','move','deposit','balance')),
  previous_date date,
  proposed_date date,
  amount_centavos integer,
  note text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (CASE WHEN kind IN ('deposit','balance') THEN amount_centavos IS NOT NULL AND amount_centavos > 0
              ELSE proposed_date IS NOT NULL AND previous_date IS NOT NULL AND proposed_date <> previous_date END)
);
CREATE INDEX booking_activity_history ON public.booking_activity (booking_id, id DESC);
CREATE UNIQUE INDEX booking_activity_one_payment ON public.booking_activity (booking_id, kind)
  WHERE kind IN ('deposit','balance');
ALTER TABLE public.booking_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.booking_activity FROM anon, authenticated, PUBLIC;
