"use client";

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, RotateCcw, X, CalendarDays, CalendarCheck, Clock3, ChartNoAxesColumn, Wallet } from "lucide-react";
import { toast } from "sonner";
import type { Booking } from "@/repositories/booking-view.repository";
import type { dashboard } from "@/repositories/analytics.repository";
import type { Change } from "@/validations/booking.schema";
import { resetDemo, updateBooking } from "@/actions/booking.actions";
import { Confirmation } from "@/components/shared/confirmation";
import { manila, monthTitle, moveMonth, pesos } from "@/lib/display";
import { BookingTable } from "./booking-table";
import { signOut } from "@/actions/account.actions";

const Calendar = dynamic(() => import("./calendar"), { ssr: false, loading: () => <p role="status" className="panel min-h-72 md:min-h-[44rem] motion-safe:animate-pulse">Loading calendar…</p> });
export type Metrics = Awaited<ReturnType<typeof dashboard>>;
type Props = { role: "staff" | "owner" | "demo"; view: string; today: string; rows: Booking[]; metrics: Metrics | null };

// 6. Load receipt and summary code only after a booking is selected.
const BookingDetails = lazy(() => import("./booking-details"));

function DetailsSkeleton() {
  return <div role="status" className="grid min-h-64 gap-6 motion-safe:animate-pulse md:grid-cols-2">
    <span className="sr-only">Loading booking details…</span>
    <div className="min-h-64 rounded-lg bg-accent"/>
    <div className="aspect-square max-h-[40dvh] rounded-lg bg-accent"/>
  </div>;
}

export function Workspace({ view, role, today, rows, metrics: m }: Props) {
  const router = useRouter();
  const saving = useRef(false);
  const [busy, start] = useTransition();
  const [proposed, propose] = useState("");
  const [selected, select] = useState("");
  const [error, setError] = useState("");
  const [review, setReview] = useState<{ action: Change; booking: Booking }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const booking = selected ? rows.find(b => b.id === selected) : undefined;
  const resetting = selected === "reset";
  // 1. Stable callbacks let memoized rows skip dialog-only updates.
  const open = useCallback((b: Booking, date = "") => {
    if (!busy) {
      setError("");
      propose(date);
      select(b.id);
    }
  }, [busy]);

  useEffect(() => {
    // 4. Bookings keeps its snapshot until navigation or mutation revalidation.
    // Preserve the existing 15-second freshness policy for the two KPI views.
    if (view === "Bookings") return;
    let lastRefresh = Date.now();
    const refresh = () => {
      if (document.hidden || saving.current || Date.now() - lastRefresh < 15_000) return;
      lastRefresh = Date.now();
      start(() => router.refresh());
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router, rows, view, start]);

  useEffect(() => {
    const modal = dialog.current;
    if (booking || resetting) {
      if (modal && !modal.open) {
        modal.showModal();
        modal.scrollTop = 0;
      }
    } else modal?.close();
  }, [booking, resetting]);

  const mutate = useCallback((action: Change | "reset", id = "") => {
    // Lock synchronously, before React commits the disabled button state.
    if (busy || saving.current) return;
    saving.current = true;
    setError("");
    start(async () => {
      try {
        const result = action === "reset" ? await resetDemo() : await updateBooking(id, action);
        if (!result.ok) {
          setError(result.message);
          toast.error(result.message);
          router.refresh();
          return;
        }
        select("");
        toast.success({ approve: "Booking confirmed", cancel: "Booking cancelled", complete: "Stay completed", reset: "Demo restored" }[action]);
        // Successful actions already revalidate the admin layout on the server.
      } catch {
        setError("Unable to verify changes. Refresh before retrying.");
      } finally {
        saving.current = false;
      }
    });
  }, [busy, router, start]);

  const approve = useCallback((booking: Booking) => setReview({ action: "approve", booking }), []);

  function month(delta: number) {
    if (!m) return;
    const url = new URL(location.href);
    url.searchParams.set("month", moveMonth(m.month, delta));
    start(() => router.push(url.pathname + url.search + url.hash, { scroll: false }));
  }
  const overview = view === "Overview";
  const schedule = useMemo(() => overview && m ? { today, month: m.month, days: m.days } : undefined, [overview, today, m]);
  const TitleIcon = view === "Bookings" ? CalendarCheck : CalendarDays;
  const icons = [Wallet, CalendarCheck, Clock3, ChartNoAxesColumn];
  const cards = m ? [
    ["Monthly booked revenue", pesos(m.booked_centavos), "By check-in date"],
    ["Confirmed bookings", m.confirmed, "Arriving this month"],
    ["Pending approvals", m.pending, "Across all dates"],
    ["Occupancy rate", m.occupancyPercent.toFixed(1) + "%", m.occupied_days + " of " + m.days + " days"],
  ] : [];
  return <div className="portal-stack" aria-busy={busy}>
    <header className="line min-h-24 flex-wrap border-b py-4">
      <div className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full border bg-white text-primary shadow-xs"><TitleIcon size={22}/></span>
        <div><h1 className="text-xl font-semibold tracking-tight">{view}</h1>
          <p className="muted">{role === "owner" ? "Owner" : role === "staff" ? "Staff" : "Demo admin"} · Manila time</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 max-sm:grow max-sm:justify-end">
        {m && <div className="line grow gap-0 rounded-lg border bg-white sm:grow-0">
          <button className="control border-0" disabled={busy} aria-label="Previous month" onClick={() => month(-1)}><ChevronLeft size={18}/></button>
          <span className="min-w-31 text-center text-sm font-semibold max-[360px]:min-w-0 max-[360px]:text-xs" aria-live="polite"><span key={m.month} className="value-update block">{monthTitle(m.month)}</span></span>
          <button className="control border-0" disabled={busy} aria-label="Next month" onClick={() => month(1)}><ChevronRight size={18}/></button>
        </div>}
        {role === "demo" ? <button className="control max-sm:px-2.5 max-[360px]:px-0" disabled={busy} onClick={() => { setError(""); select("reset"); }}><RotateCcw size={15}/><span className="max-[360px]:sr-only">Reset<span className="max-sm:sr-only"> demo</span></span></button> :
          <form action={signOut}><button className="control" disabled={busy}>Sign out</button></form>}
      </div>
    </header>
    {busy && <p role="status" className="fixed right-5 bottom-5 z-20 rounded-lg bg-foreground px-4 py-3 text-sm text-white shadow-md">Updating…</p>}
    {error && !selected && <SaveError message={error}/>}
    {overview && m && <section aria-label="Monthly overview" className="grid grid-cols-2 overflow-hidden rounded-xl border bg-white xl:grid-cols-4">
      {cards.map(([label,value,caption],i) => {
        const Icon = icons[i];
        return <div key={label} className="row-span-3 grid min-w-0 grid-rows-subgrid gap-y-2 p-3 even:border-l sm:px-5 sm:py-4 max-xl:[&:nth-child(n+3)]:border-t xl:not-first:border-l">
          <h2 className="flex items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm"><Icon className="shrink-0 text-primary" size={16} aria-hidden="true"/>{label}</h2>
          <p key={String(label) + value} className="value-update flex items-center gap-3 text-xl leading-tight font-semibold tracking-tight tabular-nums sm:text-2xl">
            {value}
            {i === 3 && <span aria-hidden="true" className="h-1 max-w-20 grow overflow-hidden rounded bg-accent">
              <span className="occupancy block h-full origin-left bg-primary" style={{ transform: `scaleX(${m.occupancyPercent / 100})` }}/>
            </span>}
          </p>
          <p className="text-xs text-muted-foreground">{caption}</p>
        </div>;
      })}
    </section>}
    {view === "Calendar" && m ? <Calendar rows={rows} metrics={m} open={open}/> :
      <BookingTable schedule={schedule} rows={rows} busy={busy} open={open} approve={approve}/>}
    <dialog ref={dialog} onCancel={event => { if (saving.current) event.preventDefault(); }} aria-labelledby="dialog-title" onClose={event => { if (!event.currentTarget.open) select(""); }} className={"panel portal-stack " + (resetting ? "" : "md:w-[min(90vw,54rem)]")}>
      <div className="line"><h2 className="heading" id="dialog-title">{resetting ? "Reset this demo?" : booking?.reference_id}</h2>
        <button className="control" disabled={busy} aria-label="Close" onClick={() => dialog.current?.close()}><X size={18}/></button>
      </div>
      {resetting && <><p>This removes your session’s bookings and receipts and restores the ten fictional stays.</p>
        <button className="cta" disabled={busy} onClick={() => mutate("reset")}>Restore sample bookings</button></>}
      {booking && <Suspense fallback={<DetailsSkeleton/>}>
        <BookingDetails onSaved={() => select("")} proposed={proposed} booking={booking} busy={busy} mutate={action => setReview({ action, booking })}/>
      </Suspense>}
      <div className="text-sm empty:hidden">
        {busy && <p role="status">Saving…</p>}
        {error && <SaveError message={error}/>}
      </div>
    </dialog>
    {review && <Confirmation title={{ approve: "Approve booking?", cancel: "Cancel booking?", complete: "Complete stay?" }[review.action]}
      action={{ approve: "Confirm booking", cancel: "Yes, cancel booking", complete: "Mark completed" }[review.action]}
      danger={review.action === "cancel"} disabled={busy} onBack={() => setReview(undefined)}
      onConfirm={() => { setReview(undefined); mutate(review.action, review.booking.id); }}>
      <p className="text-muted-foreground">{review.booking.guest_name} · {review.booking.reference_id}</p>
      <dl className="review-lines">
        <dt>Stay</dt><dd>{review.booking.package_name}</dd>
        <dt>Arrival</dt><dd>{manila(review.booking.check_in)}</dd>
        <dt>Departure</dt><dd>{manila(review.booking.check_out)}</dd>
        <dt className="review-total">Total</dt><dd className="review-total">{pesos(review.booking.total_amount_centavos)}</dd>
      </dl>
      <p className="text-muted-foreground">{{
        approve: "This reserves the dates and issues a booking confirmation. Payment verification is separate.",
        cancel: "The stay will be cancelled and its dates released. This does not issue a refund.",
        complete: "This closes the stay. Any outstanding balance stays on the booking."
      }[review.action]}</p>
    </Confirmation>}
  </div>;
}

function SaveError({ message }: { message: string }) {
  // Reload the authoritative status before allowing a potentially ambiguous retry.
  return <div role="alert" className="line flex-wrap text-red-800">{message}
    <button className="control" onClick={() => location.reload()}>Refresh bookings</button>
  </div>;
}
