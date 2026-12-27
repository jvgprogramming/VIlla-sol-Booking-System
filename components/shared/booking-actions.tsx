"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Availability, useAvailability } from "@/components/guest/availability";
import { Confirmation } from "./confirmation";
import { saveActivity } from "@/actions/booking.actions";
import { activityState } from "@/lib/booking-activity";
import { manila, pesos } from "@/lib/display";
import { localDate, schedule } from "@/lib/dates";
import { resort } from "@/config/resort.config";
import type { Booking, Activity } from "@/repositories/booking-view.repository";

type Props = { booking: Booking; admin?: boolean; proposed?: string; onSaved?: () => void };

export function BookingActions({ booking: b, admin, proposed, onSaved }: Props) {
  const { request, movable, balance, paid } = activityState(b);
  const [review, setReview] = useState<Activity["kind"]>();
  const payment = review === "deposit" || review === "balance";
  const needsSlot = review === "request" || review === "accept" || review === "move";
  const [mode, setMode] = useState<"date" | "">(proposed ? "date" : "");
  const [date, setDate] = useState(proposed ?? "");
  const [note, setNote] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  const target = request?.proposed_date ?? date;
  const current = localDate(b.check_in);
  const today = localDate(new Date());
  const [browseMonth, setBrowseMonth] = useState(current.slice(0, 7));
  const month = target.slice(0, 7) || browseMonth;
  // Only poll while choosing or reviewing dates. The transaction rechecks the slot on save.
  const slots = useAvailability(month, b.package_key, movable && (!!request || mode === "date"));
  const available = target !== current && slots?.days?.some(day => day.date === target && day.status === "available");
  function selectDate(value: string) {
    setDate(value);
    setAgreed(false);
    setError("");
  }
  const pkg = resort.packages.find(p => p.key === b.package_key);
  const preview = pkg && /^\d{4}-\d\d-\d\d$/.test(target) && target >= "1000-01-01" ? schedule(target, pkg) : null;
  const canPay = admin && b.status !== "cancelled" && balance > 0 && (!paid || b.status !== "pending");
  if (!movable && !canPay) return null;

  function reset() {
    setMode(""); setBrowseMonth(current.slice(0, 7)); setDate(""); setNote(""); setAgreed(false); setError("");
  }
  function save(kind: Activity["kind"]) {
    if (busy) return;
    setError("");
    start(async () => {
      try {
        const result = await saveActivity({ id: b.id, revision: b.revision, kind, note, agreed,
          date: kind === "request" || kind === "move" ? date : undefined });
        if (!result.ok) { setError(result.message); return; }
        reset();
        toast.success({ request: "Date change requested", accept: "Stay rescheduled", move: "Stay rescheduled",
          decline: "Date change declined", withdraw: "Date change withdrawn", deposit: "Deposit verified",
          balance: "Balance recorded" }[kind], { description: b.reference_id });
        onSaved?.();
        router.refresh();
      } catch { setError("Unable to verify the update. Refresh before trying again."); }
    });
  }

  return <fieldset disabled={busy} aria-busy={busy} className="min-w-0 space-y-3 border-t pt-4 text-sm print:hidden">
      {(request || mode === "date") && <>
        <p className="font-semibold">{request ? "Date change requested" : "Reschedule stay"}</p>
        {!request ? <>
          <label className="block">New arrival<input type="date" className="field mt-1" min={today} max="9999-12-30"
            value={date} onChange={e => selectDate(e.target.value)}/></label>
          <Availability month={month} min={today.slice(0, 7)} selected={date} current={current}
            days={slots?.days} error={slots?.error} onSelect={selectDate}
            onMonth={next => { setBrowseMonth(next); selectDate(""); }}/>
        </> : <p role="status" className="muted">{slots?.error ?? (!slots?.days ? "Checking proposed date…" :
          available ? "Proposed date currently available." : "Proposed date unavailable. Your original dates are unchanged.")}</p>}
        {preview && <div className="space-y-1 rounded-xl bg-accent p-3">
          <p>Current · {manila(b.check_in)}</p>
          <p>Proposed · {manila(preview.check_in)}</p>
          <p>Checkout · {manila(preview.check_out)}</p>
          <p>Manila time · Same package, price and payment credit.</p>
        </div>}
        {request?.note && <p className="wrap-anywhere">Guest note · {request.note}</p>}
        {(!request || admin) && <label className="block">{request ? "Reason if declining" : admin ? "Reason for move" : "Note (optional)"}
          <input className="field mt-1" maxLength={300} value={note} onChange={e => setNote(e.target.value)}/></label>}
        {admin && !request && <label className="flex gap-2"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)}/>The guest agreed to these dates.</label>}
        {!admin && <p className="muted">Your current dates stay unchanged until approval. The proposed date is not held.</p>}
      </>}
      <div className="flex flex-wrap gap-2">
        {request ? admin ? <>
          <button className="cta" disabled={!available} onClick={() => setReview("accept")}>Approve new date</button>
          <button className="control" disabled={!note.trim()} onClick={() => setReview("decline")}>Decline</button>
        </> : <button className="control" onClick={() => setReview("withdraw")}>Withdraw request</button> :
          mode === "date" ? <>
            <button className="cta" disabled={!available || !preview || (admin && (!agreed || !note.trim()))} onClick={() => setReview(admin ? "move" : "request")}>{admin ? "Confirm move" : "Send request"}</button>
            <button className="control" onClick={reset}>Back</button>
          </> : movable && <button className="control" onClick={() => setMode("date")}>{admin ? "Reschedule" : "Request date change"}</button>}
        {!mode && canPay && <button className="control" onClick={() => { reset(); setReview(paid ? "balance" : "deposit"); }}>{paid ? "Record balance" : "Verify deposit"}</button>}
      </div>
    {review && <Confirmation title={{
        deposit: "Verify deposit?", balance: "Record final payment?", move: "Move this stay?",
        request: "Request new dates?", accept: "Approve new dates?", decline: "Decline date change?",
        withdraw: "Withdraw date request?"
      }[review]} action={payment ? "Confirm payment" : {
        request: "Submit request", move: "Move stay", accept: "Reschedule stay",
        decline: "Decline request", withdraw: "Withdraw request"
      }[review]} danger={review === "decline" || review === "withdraw"}
      disabled={busy || (payment && !agreed) || (needsSlot && !available)}
      onBack={() => { setReview(undefined); if (payment) setAgreed(false); }}
      onConfirm={() => { setReview(undefined); save(review); }}>
      <p className="text-muted-foreground">{b.guest_name} · {b.reference_id}</p>
      {payment ? <>
        <dl className="review-lines">
          <dt className="review-total">{paid ? "Balance" : "Deposit"}</dt>
          <dd className="review-total">{pesos(paid ? balance : b.downpayment_centavos)}</dd>
          <dt>Remaining balance</dt><dd>{pesos(paid ? 0 : balance - b.downpayment_centavos)}</dd>
        </dl>
        <p className="text-muted-foreground">This issues a receipt without changing the booking status.</p>
        <label className="flex items-start gap-2"><input className="mt-0.5 size-4 shrink-0" type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)}/>I verified that the payment was received.</label>
      </> : <>
        {preview && <dl className="review-lines">
          <dt>Current arrival</dt><dd>{manila(b.check_in)}</dd>
          <dt>New arrival</dt><dd className="font-semibold text-primary">{manila(preview.check_in)}</dd>
          <dt>New departure</dt><dd>{manila(preview.check_out)}</dd>
        </dl>}
        {note && <p>{note}</p>}
        <p className="text-muted-foreground">{review === "request" ? "Your current dates stay in place until approval. The requested dates are not held."
          : needsSlot ? "The original dates will be released. The price and verified payments stay the same."
          : "The original stay and payments will remain unchanged."}</p>
        {needsSlot && !available && <p role="alert">Check availability again before continuing.</p>}
      </>}
    </Confirmation>}
    {busy && <p role="status">Saving…</p>}
    {error && <p role="alert" className="text-red-800">{error}</p>}
  </fieldset>;
}
