import { lazy, Suspense, useMemo, useEffect, useRef, useState } from "react";
import { pesos, monthTitle } from "@/lib/display";
import type { Metrics } from "./workspace";

const RevenueChart = lazy(() => import("./revenue-chart"));

function ChartSkeleton() {
  return <div role="status" className="h-full rounded-lg bg-accent motion-safe:animate-pulse">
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
  const previous = metrics.revenue.at(-2);
  return <section className="sol-tile sol-revenue">
    <div className="line flex-wrap gap-2"><h2>Booked revenue</h2><span className="sol-tag">6 months</span></div>
    <p className="sol-caption">Six months through {monthTitle(month)} · By check-in date</p>
    <div className="revenue-values">
      <div><small>{monthTitle(month)}</small><strong>{pesos(metrics.booked_centavos)}</strong></div>
      {previous && <div><small>{monthTitle(previous.month)}</small><strong>{pesos(previous.booked_centavos)}</strong></div>}
    </div>
    <div ref={chart} className="sol-plot">
      {!revenue.some(r => r.total > 0) && <p className="sol-zero">No booked revenue in this period</p>}
      {nearChart ? <Suspense fallback={<ChartSkeleton/>}><RevenueChart revenue={revenue}/></Suspense> : <ChartSkeleton/>}
    </div>
    <ul className="sr-only">
      {revenue.map(r => <li key={r.label}><span className="muted block">{r.label}</span>{pesos(r.total * 100)}</li>)}
    </ul>
  </section>;
}
