import { closures } from "@/repositories/operations";
import { Suspense } from "react";
import { currentSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { monthSchema, localDate } from "@/lib/dates";
import { bookings } from "@/repositories/booking-view.repository";
import { dashboard } from "@/repositories/analytics.repository";
import { Workspace } from "./workspace";

export type AdminProps = { searchParams: Promise<{ month?: string }> };
type Props = AdminProps & { view: "Overview" | "Bookings" | "Calendar" };

async function Content({ view, searchParams }: Props) {
  const query = await searchParams;
  const session = await currentSession();
  if (!session || session.role === "guest") redirect("/admin/login");
  const parsed = monthSchema.safeParse(query.month);
  const today = localDate(new Date());
  const month = parsed.success ? parsed.data : today.slice(0,7);
  const [rows, metrics, blocks] = await Promise.all([
    bookings(session.id),
    view === "Overview" ? dashboard(session.id, month) : null,
    view === "Calendar" ? closures(month) : [],
  ]);
  return <Workspace name={session.name} email={session.email} selectedMonth={month} blocks={blocks} role={session.role} view={view} today={today} rows={rows} metrics={metrics} />;
}

export function AdminPage(props: Props) {
  const placeholder = props.view === "Overview" ? <div role="status" aria-busy="true" className="motion-safe:animate-pulse">
    <span className="sr-only">Loading overview…</span>
    <div className="sol-header" aria-hidden="true"><div className="h-11 w-48 rounded-full bg-white"/><div className="ml-auto h-11 w-1/3 rounded-full bg-white"/></div>
    <div className="sol-board" aria-hidden="true">
      <div className="sol-stats">{[1,2,3,4].map(i => <div className="sol-stat sol-tile" key={i}/>)}</div>
      <div className="sol-tile sol-revenue min-h-80"/><div className="sol-tile sol-gauge"/><div className="sol-tile sol-profile"/>
      <div className="sol-tile sol-villa opacity-10"/><div className="sol-tile sol-desk"/>
    </div>
  </div> : <div role="status" aria-busy="true" className="portal-stack">
    <span className="sr-only">Loading {props.view.toLowerCase()}…</span>
    <div className="line min-h-24 flex-wrap" aria-hidden="true">
      <div><p className="muted">Dashboard · Manila time</p>
        <p className="page-title">{props.view}</p>
      </div>
      <div className="h-11 w-64 rounded-lg bg-accent motion-safe:animate-pulse" />
    </div>
    {props.view === "Calendar" ? <div aria-hidden="true" className="panel min-h-72 motion-safe:animate-pulse md:min-h-[44rem]"/> :
    <div aria-hidden="true" className="divide-y rounded-xl border bg-white px-5 motion-safe:animate-pulse">
      {Array.from({length: 9}, (_, i) => <div className="line h-17" key={i}>
        <div className="h-4 w-1/3 rounded bg-accent"/><div className="h-6 w-20 rounded bg-accent"/>
      </div>)}
    </div>}
  </div>;
  return <Suspense fallback={placeholder}><Content {...props} /></Suspense>;
}
