import "server-only";
import { scopeFilter } from "@/lib/booking-scope";
import { sql } from "@/lib/db";
import { resort } from "@/config/resort.config";
import { monthSchema } from "@/lib/dates";

type Metrics = {
  month: string;
  booked_centavos: number;
  confirmed: number;
  pending: number;
  occupied_days: number;
  days: number;
};

export async function dashboard(session: string, month: string) {
  const start = monthSchema.parse(month) + "-01";
  const rows = await sql<Metrics[]>`
    with scoped as (
      select status, total_amount_centavos,
        check_in at time zone ${resort.timeZone} as arrival,
        check_out at time zone ${resort.timeZone} as departure
      from public.bookings where ${scopeFilter(session)}
    ), stays as (
      select * from scoped where status in ('confirmed','completed')
    ), months as (
      select generate_series(${start}::timestamp - interval '5 months',
                             ${start}::timestamp, interval '1 month') as first_day
    )
    select to_char(first_day,'YYYY-MM') as month,
      coalesce(sum(total_amount_centavos), 0)::float8 as booked_centavos,
      count(*) filter (where status = 'confirmed')::int as confirmed,
      (select count(*)::int from scoped where status = 'pending') as pending,
      (select count(*)::int from generate_series(first_day, first_day + interval '1 month - 1 day', interval '1 day') d
       where exists (select 1 from stays s where s.arrival < d + interval '1 day' and s.departure > d)) as occupied_days,
      ((first_day + interval '1 month')::date - first_day::date) as days
    from months left join stays on arrival >= first_day and arrival < first_day + interval '1 month'
    group by first_day order by first_day`;
  const current = rows.at(-1)!;
  return {
    ...current,
    occupancyPercent: current.occupied_days * 100 / current.days,
    revenue: rows.map(({ month, booked_centavos }) => ({ month, booked_centavos })),
  };
}
