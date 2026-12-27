"use client";

import Link from "next/link";
import { resort } from "@/config/resort.config";
import type { Block } from "@/repositories/operations";
import { activityState } from "@/lib/booking-activity";
import { localDate } from "@/lib/dates";

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, X, CalendarDays, CalendarCheck } from "lucide-react";
import { toast } from "sonner";
import type { Booking } from "@/repositories/booking-view.repository";
import type { dashboard } from "@/repositories/analytics.repository";
import type { Change } from "@/validations/booking.schema";
import { updateBooking } from "@/actions/booking.actions";
import { Confirmation } from "@/components/shared/confirmation";
import { manila, monthTitle, moveMonth, pesos } from "@/lib/display";
import { DashboardTools, Overview } from "./overview";
import { BookingTable } from "./booking-table";

const Calendar = dynamic(() => import("./calendar"), { ssr: false, loading: () => <p role="status" className="panel min-h-72 md:min-h-[44rem] motion-safe:animate-pulse">Loading calendar…</p> });
export type Metrics = Awaited<ReturnType<typeof dashboard>>;
type Props = { name?: string; email: string; selectedMonth: string; blocks: Block[]; role: "staff" | "owner"; view: string; today: string; rows: Booking[]; metrics: Metrics | null };

// 6. Load receipt and summary code only after a booking is selected.
const BookingDetails = lazy(() => import("./booking-details"));

function DetailsSkeleton() {
  return <div role="status" className="grid min-h-64 gap-6 motion-safe:animate-pulse md:grid-cols-2">
    <span className="sr-only">Loading booking details…</span>
    <div className="min-h-64 rounded-lg bg-accent"/>
    <div className="aspect-square max-h-[40dvh] rounded-lg bg-accent"/>
  </div>;
}

export function Workspace({ name, email, selectedMonth, blocks, view, role, today, rows, metrics: m }: Props) {
  const router = useRouter();
  const saving = useRef(false);
  const [busy, start] = useTransition();
  const [proposed, propose] = useState("");
  const [selected, select] = useState("");
  const [error, setError] = useState("");
  const [review, setReview] = useState<{ action: Change; booking: Booking }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const booking = selected ? rows.find(b => b.id === selected) : undefined;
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
    // Preserve the existing 15-second freshness policy for Overview and Calendar.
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
    if (booking) {
      if (modal && !modal.open) {
        modal.showModal();
        modal.scrollTop = 0;
      }
    } else modal?.close();
  }, [booking]);

  const mutate = useCallback((action: Change, stay: Booking) => {
    // Lock synchronously, before React commits the disabled button state.
    if (busy || saving.current) return;
    saving.current = true;
    setError("");
    start(async () => {
      try {
        const result = await updateBooking(stay.id, action);
        if (!result.ok) {
          setError(result.message);
          toast.error(result.message);
          router.refresh();
          return;
        }
        select("");
        toast.success({ approve: "Booking confirmed", cancel: "Booking cancelled", complete: "Stay completed", arrive: "Guest checked in", depart: "Guest checked out", noShow: "No-show recorded" }[action],
          { description: stay.reference_id });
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
    const url = new URL(location.href);
    url.searchParams.set("month", moveMonth(selectedMonth, delta));
    start(() => router.push(url.pathname + url.search + url.hash, { scroll: false }));
  }
  const overview = view === "Overview";
  const schedule = useMemo(() => overview && m ? { today, month: m.month, days: m.days } : undefined, [overview, today, m]);
  const TitleIcon = view === "Bookings" ? CalendarCheck : CalendarDays;
  const desk = useMemo(() => overview ? rows.filter(b => b.status === "confirmed" &&
    (b.arrived_at || localDate(b.check_in) === today || localDate(b.check_out) === today))
    .sort((a,b) => +a.check_in - +b.check_in) : [], [overview, rows, today]);
  const displayName = name?.trim() || (role === "owner" ? "Villa Sol Owner" : "Villa Sol Staff");
  return <div className="portal-stack" aria-busy={busy}>
    <header className="sol-header">
      <div className="sol-greeting">
        {overview ? <>
          <h1 aria-label="Overview">Hello, {name?.trim().split(/\s+/)[0] || (role === "owner" ? "Owner" : "Staff")}!</h1>
          <p>{resort.name} · {manila(new Date(today+"T12:00:00+08:00"),"EEEE, MMMM d")} · Manila</p>
        </> : <h1 className="flex items-center gap-2"><TitleIcon size={23}/>{view}</h1>}
      </div>
      {overview && m && <DashboardTools pending={m.pending}/>}
      {view !== "Bookings" && <div className="sol-period">
          <button className="control border-0" disabled={busy} aria-label="Previous month" onClick={() => month(-1)}><ChevronLeft size={18}/></button>
          <span className="min-w-31 text-center text-sm font-semibold max-[360px]:min-w-0 max-[360px]:text-xs" aria-live="polite"><span key={selectedMonth} className="value-update block">{monthTitle(selectedMonth)}</span></span>
          <button className="control border-0" disabled={busy} aria-label="Next month" onClick={() => month(1)}><ChevronRight size={18}/></button>
        </div>}
      {!overview && <Link className="cta" href="/admin/new">New booking</Link>}
    </header>
    {busy && <p role="status" className="fixed right-5 bottom-5 z-20 rounded-lg bg-foreground px-4 py-3 text-sm text-white shadow-md">Updating…</p>}
    {error && !selected && <SaveError message={error}/>}
    {overview && m && <Overview metrics={m} role={role} name={displayName} email={email} desk={desk} today={today} open={open}/>}
    {view === "Calendar" ? <Calendar blocks={blocks} rows={rows} month={selectedMonth} open={open}/> :
      <BookingTable schedule={schedule} rows={rows} busy={busy} open={open} approve={approve}/>}
    <dialog ref={dialog} onCancel={event => { if (saving.current) event.preventDefault(); }} aria-labelledby="dialog-title" onClose={event => { if (!event.currentTarget.open) select(""); }} className="panel portal-stack md:w-[min(90vw,54rem)]">
      <div className="line"><h2 className="heading" id="dialog-title">{booking?.reference_id}</h2>
        <button className="control" disabled={busy} aria-label="Close" onClick={() => dialog.current?.close()}><X size={18}/></button>
      </div>
      {booking && <Suspense fallback={<DetailsSkeleton/>}>
        <BookingDetails onSaved={() => select("")} proposed={proposed} booking={booking} busy={busy} mutate={action => setReview({ action, booking })}/>
      </Suspense>}
      <div className="text-sm empty:hidden">
        {busy && <p role="status">Saving…</p>}
        {error && <SaveError message={error}/>}
      </div>
    </dialog>
    {review && <Confirmation title={{ approve: "Approve booking?", cancel: "Cancel booking?", complete: "Complete stay?", arrive: "Check guest in?", depart: "Check guest out?", noShow: "Mark as a no-show?" }[review.action]}
      action={{ approve: "Confirm booking", cancel: "Yes, cancel booking", complete: "Mark completed", arrive: "Check in", depart: "Check out", noShow: "Mark no-show" }[review.action]}
      danger={review.action === "cancel" || review.action === "noShow"} disabled={busy} onBack={() => setReview(undefined)}
      onConfirm={() => { setReview(undefined); mutate(review.action, review.booking); }}>
      <p className="text-muted-foreground">{review.booking.guest_name} · {review.booking.reference_id}</p>
      <dl className="review-lines">
        <dt>Stay</dt><dd>{review.booking.package_name}</dd>
        <dt>Arrival</dt><dd>{manila(review.booking.check_in)}</dd>
        <dt>Departure</dt><dd>{manila(review.booking.check_out)}</dd>
        <dt>Outstanding</dt><dd>{pesos(activityState(review.booking).balance)}</dd>
        <dt className="review-total">Total</dt><dd className="review-total">{pesos(review.booking.total_amount_centavos)}</dd>
      </dl>
      <p className="text-muted-foreground">{{
        arrive: "This records the arrival time and marks the guest as in house.",
        depart: "This completes the stay. Any unpaid balance remains outstanding and the original dates stay reserved.",
        noShow: "This cancels the reservation and releases its dates. No refund is issued.",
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
