import { Suspense } from "react";
import { DemoEntry } from "@/components/shared/demo-entry";
import { currentSession } from "@/lib/session";
import { demoMode } from "@/lib/booking-scope";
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
  if (session?.role === "guest" || (!session && !demoMode())) redirect("/login?next=admin");
  if (!session) return <section className="panel mx-auto mt-12 max-w-xl space-y-4"><h1 className="heading">Demo admin</h1>
    <p>Start a private demo session to continue.</p><DemoEntry /></section>;
  const parsed = monthSchema.safeParse(query.month);
  const today = localDate(new Date());
  const month = parsed.success ? parsed.data : today.slice(0,7);
  // 4. Bookings spans all dates and never needs the monthly analytics query.
  const [rows, metrics] = await Promise.all([
    bookings(session.id),
    view === "Bookings" ? null : dashboard(session.id, month),
  ]);
  return <Workspace role={session.role} view={view} today={today} rows={rows} metrics={metrics} />;
}

export function AdminPage(props: Props) {
  const placeholder = <div role="status" aria-busy="true" className="portal-stack">
    <span className="sr-only">Loading {props.view.toLowerCase()}…</span>
    <div className="line min-h-24 flex-wrap" aria-hidden="true">
      <div><p className="muted">Demo admin · Manila time</p>
        <p className="page-title">{props.view}</p>
      </div>
      <div className="h-11 w-64 rounded-lg bg-accent motion-safe:animate-pulse" />
    </div>
    {props.view === "Overview" && <div aria-hidden="true" className="grid gap-px overflow-hidden rounded-xl border bg-accent motion-safe:animate-pulse grid-cols-2 xl:grid-cols-4">
      {Array.from({length: 4}, (_, i) => <div className="h-26 bg-white p-4" key={i}>
        <div className="mb-4 h-4 w-1/2 rounded bg-accent"/><div className="h-7 w-2/3 rounded bg-accent"/>
      </div>)}
    </div>}
    {props.view === "Calendar" ? <div aria-hidden="true" className="panel min-h-72 motion-safe:animate-pulse md:min-h-[44rem]"/> :
    <div aria-hidden="true" className="divide-y rounded-xl border bg-white px-5 motion-safe:animate-pulse">
      {Array.from({length: 9}, (_, i) => <div className="line h-17" key={i}>
        <div className="h-4 w-1/3 rounded bg-accent"/><div className="h-6 w-20 rounded bg-accent"/>
      </div>)}
    </div>}
  </div>;
  return <Suspense fallback={placeholder}><Content {...props} /></Suspense>;
}
