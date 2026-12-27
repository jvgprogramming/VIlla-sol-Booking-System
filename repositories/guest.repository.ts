import "server-only";
import { sql } from "@/lib/db";

type Guest = {
  id: string; requesting: boolean; email: string; name: string | null;
  history: { reference: string; status: string; checkIn: string; package: string }[];
};

function guestFilter() {
  return sql`u.deleted_at is null and u.email is not null and u.is_super_admin is not true
    and not exists (select 1 from villa_private.team t where t.user_id = u.id)`;
}

export async function guestAccounts(search: string) {
  return sql<Guest[]>`
    select u.id, u.email, exists(select 1 from villa_private.staff_requests r where r.user_id=u.id and r.decision is null) as requesting, u.raw_user_meta_data->>'full_name' as name,
      coalesce((select json_agg(json_build_object(
        'reference', b.reference_id, 'status', b.status, 'checkIn', b.check_in, 'package', b.package_name
      ) order by b.check_in desc)
        from public.bookings b where b.guest_user_id = u.id and b.demo_session_id is null), '[]') as history
    from auth.users u
    where ${guestFilter()}
      and strpos(lower(concat_ws(' ', u.email, u.raw_user_meta_data->>'full_name')), lower(${search})) > 0
    order by u.created_at desc limit 51`;
}

export async function canResetGuest(id: string) {
  const [guest] = await sql`select 1 from auth.users u where u.id = ${id} and ${guestFilter()}
    and not exists(select 1 from villa_private.staff_requests r where r.user_id = u.id and r.decision is null)`;
  return !!guest;
}
