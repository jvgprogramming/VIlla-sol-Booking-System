-- Keep guest, front-desk and legacy isolated bookings mutually exclusive.
alter type public.payment_method add value if not exists 'cash';
alter table public.bookings
  add column entered_by uuid,
  add column source text not null default 'online',
  add column arrived_at timestamptz,
  add column departed_at timestamptz,
  add column no_show_at timestamptz,
  alter column receipt_object_key drop not null,
  alter column guest_email drop not null,
  drop constraint booking_owner_scope,
  add constraint booking_owner_scope check (
    num_nonnulls(demo_session_id, guest_user_id, entered_by) = 1
    and ((entered_by is null and source = 'online' and guest_email is not null and receipt_object_key is not null)
      or (entered_by is not null and source in ('walk-in','phone','messenger','other')
        and num_nonnulls(guest_phone,guest_email) > 0))
  ),
  add constraint visit_order check (
    (arrived_at is null or status in ('confirmed','completed'))
    and (departed_at is null or (arrived_at is not null and departed_at >= arrived_at and status='completed'))
    and (no_show_at is null or (arrived_at is null and status='cancelled'))
  );
create unique index front_desk_retry on public.bookings(entered_by,request_id) where entered_by is not null;

create table villa_private.staff_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  decision text check (decision in ('approved','declined','revoked')),
  decided_by uuid,
  decided_at timestamptz
);
create table villa_private.closures (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  reason text not null check (length(trim(reason)) between 1 and 160),
  created_by uuid not null,
  released_at timestamptz,
  released_by uuid,
  exclude using gist (tstzrange(starts_at,ends_at,'[)') with &&) where (released_at is null)
);
alter table villa_private.closures enable row level security;
alter table villa_private.staff_requests enable row level security;
revoke all on villa_private.closures, villa_private.staff_requests from public, anon, authenticated;

-- Serialize closure creation against approvals, new requests and changed dates.
create function villa_private.guard_calendar() returns trigger language plpgsql
set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(841029);
  if tg_table_name='closures' then
    if exists(select 1 from public.bookings where demo_session_id is null
      and status in ('confirmed','completed') and check_in < new.ends_at and check_out > new.starts_at) then
      raise exclusion_violation using message='Reserved stay overlaps closure';
    end if;
  elsif exists(select 1 from villa_private.closures where released_at is null
      and starts_at < new.check_out and ends_at > new.check_in) then
    raise exclusion_violation using message='Property closed';
  end if;
  return new;
end $$;
revoke all on function villa_private.guard_calendar() from public, anon, authenticated;
create trigger guard_closure before insert or update of starts_at,ends_at on villa_private.closures
  for each row execute function villa_private.guard_calendar();
create trigger guard_property_dates before insert or update of check_in,check_out,status on public.bookings
  for each row when (new.demo_session_id is null and new.status in ('confirmed','pending'))
  execute function villa_private.guard_calendar();
