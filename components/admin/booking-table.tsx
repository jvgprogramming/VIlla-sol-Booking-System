import Link from "next/link";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { bookingUrl, defaults, filterBookings, sortBookings, pageSize, readQuery, type Filters } from "./booking-query";
import { Search, ArrowDownUp, SearchX, CalendarDays, Clock3, CalendarCheck, CircleCheck, CircleX } from "lucide-react";
import type { Booking } from "@/repositories/booking-view.repository";
import { manila, pesos } from "@/lib/display";
import { activityState } from "@/lib/booking-activity";
import { StaySchedule, type ScheduleDates } from "./stay-schedule";

const statuses = [
  ["", "All stays", CalendarDays], ["pending", "Pending", Clock3], ["confirmed", "Confirmed", CalendarCheck],
  ["completed", "Completed", CircleCheck], ["cancelled", "Cancelled", CircleX],
] as const;

type Props = { schedule?: ScheduleDates; rows: Booking[]; open: (b: Booking) => void; approve: (b: Booking) => void; busy: boolean };

type ToolbarProps = Pick<Props, "schedule" | "open" | "busy"> & {
  filters: Filters; filtered: Booking[]; counts: Map<string, number>;
};

function Toolbar({ filters, filtered, counts, schedule, open, busy }: ToolbarProps) {
  const [draft, setDraft] = useState(filters);
  const [previous, setPrevious] = useState(filters);
  const timer = useRef<number | undefined>(undefined);
  // Back/forward and external filter resets must also update the controls.
  if (filters !== previous) {
    setPrevious(filters);
    setDraft(filters);
  }
  useEffect(() => {
    const cancel = () => {
      window.clearTimeout(timer.current);
      setDraft(filters);
    };
    window.addEventListener("popstate", cancel);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener("popstate", cancel);
    };
  }, [filters]);

  function commit(next: Filters) {
    window.clearTimeout(timer.current);
    // Native history updates Next's search params without a server navigation.
    window.history.replaceState(null, "", bookingUrl(location.href, next, 1));
  }
  function change(patch: Partial<Filters>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    window.clearTimeout(timer.current);
    // 2. Only commit the latest draft. Local filtering has no request to abort.
    timer.current = window.setTimeout(() => commit(next), 300);
  }
  const search = <label className="relative min-w-0 grow basis-60">
    <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"/>
    <input className="field min-h-11 py-2.5 pl-10 text-sm" aria-label="Search guest or reference" type="search" placeholder="Search guest or reference" value={draft.q} onChange={e => change({ q: e.target.value })}/>
  </label>;
  return (
    <form role="search" className="min-w-0" onSubmit={event => { event.preventDefault(); commit(draft); }}>
      {schedule && <>
        <div role="group" aria-label="Filter stays by status" className="mb-4 flex gap-6 overflow-x-auto border-b">
          {statuses.map(([value, label, Icon]) => <button type="button" key={value}
            aria-pressed={draft.status === value} onClick={() => commit({ ...draft, status: value })}
            className="flex min-h-12 shrink-0 items-center gap-2 border-b-2 border-transparent px-1 text-sm font-medium text-muted-foreground hover:text-primary focus-visible:-outline-offset-4 aria-pressed:border-primary aria-pressed:text-foreground [&[aria-pressed=true]>svg]:text-primary">
            <Icon size={17}/>{label} ({counts.get(value) ?? 0})
          </button>)}
        </div>
        <StaySchedule key={schedule.month} {...schedule} rows={filtered} open={open} busy={busy}>{search}</StaySchedule>
      </>}
      <div id="all-bookings" className={"line flex-wrap pb-4 " + (schedule ? "mt-4 sm:mt-6" : "")}>
        <h2 className="text-xl font-semibold tracking-tight">All bookings <span className="muted font-normal tracking-normal">({filtered.length})</span></h2>
        <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:w-full">
          {!schedule && search}
          <select aria-label="Filter status" className="field w-auto grow py-2.5 text-sm" value={draft.status} onChange={e => change({ status: e.target.value })}>
            <option value="">All statuses</option>
            {["Pending","Confirmed","Completed","Cancelled"].map(s => <option key={s} value={s.toLowerCase()}>{s}</option>)}
          </select>
          <label className="relative min-w-0 grow"><ArrowDownUp size={16} className="pointer-events-none absolute top-1/2 left-3 hidden -translate-y-1/2 sm:block"/>
            <select aria-label="Sort bookings" className="field py-2.5 text-sm sm:pl-9" value={draft.sort} onChange={e => change({ sort: e.target.value })}>
              <option value="priority">Pending first</option><option value="arrival">Earliest arrival</option><option value="total">Highest total</option>
            </select>
          </label>
        </div>
      </div>
    </form>
  );
}

export const BookingTable = memo(function BookingTable({ rows, open, approve, busy, schedule }: Props) {
  // 5. Read committed values on initial render, reload and history navigation.
  const params = useSearchParams();
  const { q, status, sort, page: requested } = readQuery(params);
  const filters = useMemo(() => ({ q, status, sort }), [q, status, sort]);
  // 1. Changing sort order reuses the filtered array.
  const searched = useMemo(() => filterBookings(rows, q, ""), [rows, q]);
  const counts = useMemo(() => {
    const totals = new Map([["", searched.length]]);
    for (const b of searched) totals.set(b.status, (totals.get(b.status) ?? 0) + 1);
    return totals;
  }, [searched]);
  const filtered = useMemo(() => filterBookings(searched, "", status), [searched, status]);
  const matches = useMemo(() => sortBookings(filtered, sort), [filtered, sort]);
  // 3. Clamp stale page links and mount only one page of rows.
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(requested, pages);
  const visible = matches.slice((page - 1) * pageSize, page * pageSize);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    if (requested !== page) history.replaceState(null, "", bookingUrl(location.href, filters, page));
  }, [requested, filters, page]);

  function navigate(next: number) {
    history.pushState(null, "", bookingUrl(location.href, filters, next));
    section.current?.focus();
    section.current?.scrollIntoView({ block: "start" });
  }
  return <section ref={section} tabIndex={-1} aria-label="All bookings" className="min-w-0">
    <Toolbar filters={filters} filtered={filtered} counts={counts} schedule={schedule} open={open} busy={busy}/>
    <span className="sr-only" role="status">{matches.length} bookings. Page {page} of {pages}.</span>
    {matches.length === 0 ? <div className="grid justify-items-center gap-3 rounded-3xl bg-white py-12 text-center">
        <SearchX className="text-muted-foreground"/>
        {rows.length ? <><p>No matches. Try another guest or status.</p>
          <button className="control" onClick={() => {
            history.replaceState(null, "", bookingUrl(location.href, defaults, 1));
            section.current?.querySelector("input")?.focus();
          }}>Clear filters</button></> :
          <><p>No bookings yet.</p><Link className="control" href="/admin/new">Create a booking</Link></>}
      </div> :
      <table aria-label="Bookings" className="block w-full text-left text-sm tabular-nums xl:table xl:rounded-xl xl:border xl:border-separate xl:border-spacing-0">
        <thead className="sr-only bg-background text-xs text-muted-foreground xl:not-sr-only xl:sticky xl:top-0 xl:z-10"><tr>
          {["Guest / Reference","Stay / Guests","Arrival · Manila","Total / Method","Status","Actions"].map(label => <th scope="col" className="px-3 py-4 [&:nth-child(4)]:text-right" key={label}>{label}</th>)}
        </tr></thead>
        <tbody className="grid gap-4 xl:table-row-group">
          {visible.map(b => <BookingRow key={b.id} booking={b} open={open} approve={approve} busy={busy}/>)}
        </tbody>
      </table>}
    {pages > 1 && <nav aria-label="Booking pages" className="line border-t p-4 text-sm">
      <button className="control" disabled={page === 1} onClick={() => navigate(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="control" disabled={page === pages} onClick={() => navigate(page + 1)}>Next</button>
    </nav>}
  </section>;
});

type RowProps = Omit<Props, "rows"> & { booking: Booking };

const BookingRow = memo(function BookingRow({ booking: b, open, approve, busy }: RowProps) {
  return <tr className="grid grid-cols-2 items-center gap-3 bg-white p-4 max-xl:overflow-hidden max-xl:rounded-xl max-xl:border sm:grid-cols-3 xl:table-row xl:[&>td]:border-t xl:hover:bg-[#f7fbfb] [&>td]:min-w-0 xl:[&>td]:px-3 xl:[&>td]:py-3">
    <td className="col-span-2 wrap-anywhere max-sm:border-b max-sm:border-dashed max-sm:pb-3 sm:col-span-1 xl:max-w-60"><div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-primary">{b.guest_name.split(/\s+/).slice(0,2).map(s => s[0]).join("").toUpperCase()}</span>
      <div><strong className="font-semibold">{b.guest_name}</strong><span className="muted block text-xs">{b.reference_id}</span>{activityState(b).request && <span className="block text-xs font-medium text-primary">Date change requested</span>}</div>
    </div></td>
    <td>{b.package_name}<span className="muted block text-xs">{b.guest_count} guests</span></td>
    <td>{manila(b.check_in,"MMM d, yyyy")}<span className="muted block text-xs">{manila(b.check_in,"h:mm a")}</span></td>
    <td className="font-semibold tabular-nums max-xl:text-primary xl:text-right">{pesos(b.total_amount_centavos)}<span className="muted block text-xs font-normal">{b.payment_method === "cash" ? "Cash" : b.payment_method === "gcash" ? "GCash" : "Bank transfer"}</span></td>
    <td><span key={b.status} className={"value-update chip " + b.status}>{b.no_show_at ? "No-show" : b.arrived_at && !b.departed_at ? "In house" : b.status}</span></td>
    <td className="col-span-2 max-sm:-mx-4 max-sm:-mb-4 max-sm:bg-background max-sm:px-4 max-sm:py-3 sm:col-span-1"><div className="flex flex-wrap gap-2 max-sm:justify-between">
      <button disabled={busy} className="control px-3" onClick={() => open(b)}>Details</button>
      {b.status === "pending" && <button disabled={busy} className="cta px-3" onClick={() => approve(b)}>Approve</button>}
    </div></td>
  </tr>;
});
