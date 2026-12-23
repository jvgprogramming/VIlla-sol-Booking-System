import Link from "next/link";
import FullCalendar from "@fullcalendar/react";
import interactionPlugin from "@fullcalendar/interaction";
import { activityState } from "@/lib/booking-activity";
import dayGridPlugin from "@fullcalendar/daygrid";
import { lazy, Suspense, useMemo, useEffect, useRef, useState } from "react";
import type { Booking } from "@/repositories/booking-view.repository";
import type { Metrics } from "./workspace";
import { manila, pesos, monthTitle, moveMonth } from "@/lib/display";
import { localDate, shiftDate } from "@/lib/dates";

// 6. Recharts stays outside both Bookings and the initial calendar load.
const RevenueChart = lazy(() => import("./revenue-chart"));

function ChartSkeleton() {
  return <div role="status" className="min-h-60 rounded-lg bg-accent motion-safe:animate-pulse">
    <span className="sr-only">Loading revenue chart…</span>
  </div>;
}

type Props = { rows: Booking[]; metrics: Metrics; open: (b: Booking, date?: string) => void };

export default function Calendar({ rows, metrics, open }: Props) {
  const month = metrics.month;
  const chart = useRef<HTMLDivElement>(null);
  const [nearChart, setNearChart] = useState(false);
  useEffect(() => {
    // Keep the numeric summary available even before the chart bundle loads.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNearChart(true);
      observer.disconnect();
    }, { rootMargin: "400px" });
    if (chart.current) observer.observe(chart.current);
    return () => observer.disconnect();
  }, []);
  const nextMonth = moveMonth(month, 1);
  const stays = useMemo(() => rows.map(b => ({
    b, start: localDate(b.check_in),
    end: shiftDate(localDate(new Date(b.check_out.getTime() - 1)),1),
  })).filter(s => s.start < nextMonth + "-01" && s.end > month + "-01")
    .sort((a,b) => +a.b.check_in - +b.b.check_in), [rows, month, nextMonth]);
  const byId = useMemo(() => new Map(stays.map(({ b }) => [b.id, b])), [stays]);
  const revenue = useMemo(() => metrics.revenue.map(r => ({
    label: monthTitle(r.month).slice(0,3), total: r.booked_centavos / 100,
  })), [metrics.revenue]);
  return <div className="portal-stack">
    <section className="panel space-y-4">
      <h2 className="heading">Master calendar</h2>
      <p className="muted">Drag an upcoming stay to review a new date, or open it and choose Reschedule.</p>
      <div className="hidden min-h-[34rem] md:block">
        <FullCalendar key={month} plugins={[dayGridPlugin, interactionPlugin]} initialView="dayGridMonth" initialDate={month + "-01"}
          headerToolbar={false} height="auto" dayMaxEvents={4} fixedWeekCount={false} showNonCurrentDates={false}
          eventDurationEditable={false}
          eventDrop={({ event, revert }) => {
            const booking = byId.get(event.id);
            const date = event.startStr.slice(0, 10);
            // The saved slot stays visible until the server accepts the reviewed move.
            revert();
            if (booking && date) open(booking, date);
          }}
          events={stays.map(({ b, start, end }) => ({
            startEditable: activityState(b).movable && !activityState(b).request, id: b.id, title: b.guest_name, start, end, allDay: true, backgroundColor: "transparent", borderColor: "transparent",
          }))}
          eventContent={({ event }) => {
            const b = byId.get(event.id);
            if (!b) return null;
            return <button className={"block w-full rounded p-1.5 text-left text-xs whitespace-normal hover:underline " + b.status}
              onClick={() => open(b)}>
              <strong className="block wrap-anywhere">{b.guest_name}</strong>
              {b.package_name} · {manila(b.check_in,"h:mm a")}<span className="block capitalize">{b.status}</span>
            </button>;
          }}/>
      </div>
      {!stays.length && <p className="muted">No stays this month. <Link className="underline" href="/admin/bookings">View all bookings</Link></p>}
      <div className="space-y-2 md:hidden">
        {stays.map(({ b }) => <button key={b.id} className="w-full rounded-lg border p-4 text-left hover:border-primary" onClick={() => open(b)}>
          <span className="line flex-wrap"><strong className="wrap-anywhere">{b.guest_name}</strong><span className={"chip " + b.status}>{b.status}</span></span>
          <span className="muted block">{b.package_name}</span>
          <span className="muted"><span className="whitespace-nowrap">{manila(b.check_in,"MMM d, h:mm a")}</span> – <span className="whitespace-nowrap">{manila(b.check_out, localDate(b.check_in) === localDate(b.check_out) ? "h:mm a" : "MMM d, h:mm a")}</span></span>
        </button>)}
      </div>
    </section>
    <section className="panel space-y-4">
      <h2 className="heading">Booked revenue</h2>
      <p className="muted">Six months through {monthTitle(month)} · PHP · Confirmed and completed stays by check-in month</p>
      <div ref={chart} className="h-60">
        {!revenue.some(r => r.total > 0) ?
          <p className="muted grid h-full place-content-center text-center">No booked revenue in this period.
            <Link href="/admin/bookings" className="underline">View bookings</Link></p> :
          nearChart ? <Suspense fallback={<ChartSkeleton/>}><RevenueChart revenue={revenue}/></Suspense> : <ChartSkeleton/>}
      </div>
      <ul className="grid grid-cols-2 gap-3 border-t pt-4 text-sm tabular-nums sm:grid-cols-6">
        {revenue.map(r => <li key={r.label}><span className="muted block">{r.label}</span>{pesos(r.total * 100)}</li>)}
      </ul>
    </section>
  </div>;
}
