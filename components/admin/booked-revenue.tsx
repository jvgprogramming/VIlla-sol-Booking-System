import Link from "next/link";
import { lazy, Suspense, useMemo, useEffect, useRef, useState } from "react";
import { pesos, monthTitle } from "@/lib/display";
import type { Metrics } from "./workspace";

const RevenueChart = lazy(() => import("./revenue-chart"));

function ChartSkeleton() {
  return <div role="status" className="min-h-60 rounded-lg bg-accent motion-safe:animate-pulse">
    <span className="sr-only">Loading revenue chart…</span>
  </div>;
}

export function BookedRevenue({ metrics }: { metrics: Metrics }) {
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
  const revenue = useMemo(() => metrics.revenue.map(r => ({
    label: monthTitle(r.month).slice(0,3), total: r.booked_centavos / 100,
  })), [metrics.revenue]);
  return <section className="panel space-y-4">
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
  </section>;
}
