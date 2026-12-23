-- One property. Existing demo rows keep their original session, expiry and constraints.
set local search_path to public, extensions;
alter table public.bookings
  alter column demo_session_id drop not null,
  add column guest_user_id uuid,
  add constraint booking_owner_scope check (num_nonnulls(demo_session_id, guest_user_id) = 1),
  add constraint property_no_overlap exclude using gist (
    tstzrange(check_in, check_out, '[)') with &&
  ) where (demo_session_id is null and status in ('confirmed','completed'));

-- Keep historical reservations even when a Supabase identity is retired.
create unique index property_booking_reference on public.bookings(reference_id)
  where demo_session_id is null;
create unique index property_booking_request on public.bookings(guest_user_id, request_id)
  where demo_session_id is null;
create index property_guest_history on public.bookings(guest_user_id, created_at desc)
  where demo_session_id is null;
create index property_calendar on public.bookings(status, check_in)
  where demo_session_id is null;

-- Only trusted database operators grant staff access. No client table access.
create schema if not exists villa_private;
revoke all on schema villa_private from public, anon, authenticated;
create table villa_private.team (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','staff'))
);
alter table villa_private.team enable row level security;
revoke all on villa_private.team from public, anon, authenticated;
