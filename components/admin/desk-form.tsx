"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { resort } from "@/config/resort.config";
import { quote, staySchema } from "@/services/pricing.service";
import { manila, pesos } from "@/lib/display";
import { deskSchema, type DeskInput } from "@/validations/operations";
import { addDeskStay } from "@/actions/booking.actions";
import { Confirmation } from "@/components/shared/confirmation";

const extras = [["mattress","Extra mattresses"],["grill","Grill"],["videoke","Videoke"]] as const;

export function DeskForm({ today }: { today: string }) {
  const router = useRouter();
  const [stay, setStay] = useState({ packageKey: "day", guestCount: 1, date: today, mattress: 0, grill: 0, videoke: 0 });
  const [review, setReview] = useState<DeskInput>();
  const [error, setError] = useState("");
  const [busy, run] = useTransition();
  const request = useRef("");
  const valid = staySchema.safeParse(stay);
  const price = valid.success && stay.date <= "9999-12-30" ? quote(valid.data) : null;
  function prepare(form: HTMLFormElement) {
    setError("");
    const data = new FormData(form);
    request.current ||= crypto.randomUUID();
    const parsed = deskSchema.safeParse({
      ...stay, requestId: request.current, source: data.get("source"), guestName: data.get("name"),
      guestPhone: data.get("phone") || undefined, guestEmail: data.get("email") || undefined,
      specialRequests: data.get("notes"), paymentMethod: data.get("method"),
    });
    if (!parsed.success || !price) return setError("Check the stay and guest name. Include an email or Philippine mobile number.");
    setReview(parsed.data);
  }
  function save() {
    if (!review) return;
    setReview(undefined);
    run(async () => {
      try {
        const result = await addDeskStay(review);
        if (!result.ok) return setError(result.message);
        toast.success("Booking confirmed", { description: result.data });
        router.push("/admin/bookings?q=" + encodeURIComponent(result.data));
      } catch { setError("Unable to confirm. Check the bookings list before retrying."); }
    });
  }
  return <form className="portal-stack py-6" onSubmit={e => { e.preventDefault(); prepare(e.currentTarget); }}>
    <div className="line flex-wrap gap-2"><h1 className="page-title">New booking</h1><Link href="/admin/calendar" className="control">View calendar</Link></div>
    <fieldset disabled={busy} className="grid min-w-0 items-start gap-5 xl:grid-cols-[1fr_19rem]">
      <div className="panel grid min-w-0 gap-4 sm:grid-cols-2">
        <h2 className="heading sm:col-span-2">Guest details</h2>
        <label>Guest name<input name="name" required minLength={2} maxLength={100} className="field mt-1"/></label>
        <label>Booking source<select name="source" className="field mt-1">
          <option value="walk-in">Walk-in</option><option value="phone">Phone</option>
          <option value="messenger">Messenger</option><option value="other">Other</option>
        </select></label>
        <p className="muted sm:col-span-2">Provide a mobile number or email. This reservation won’t create an account.</p>
        <label>Mobile number<input name="phone" type="tel" placeholder="09XX XXX XXXX" className="field mt-1"/></label>
        <label>Email address<input name="email" type="email" className="field mt-1"/></label>
        <h2 className="heading border-t pt-4 sm:col-span-2">Stay details</h2>
        <label>Arrival date<input type="date" required min={today} max="9999-12-30" value={stay.date}
          onChange={e => setStay({...stay,date:e.target.value})} className="field mt-1"/></label>
        <label>Package<select className="field mt-1" value={stay.packageKey} onChange={e => setStay({...stay,packageKey:e.target.value})}>
          {resort.packages.map(p => <option key={p.key} value={p.key}>{p.name} · {p.start}–{p.end}</option>)}
        </select></label>
        <label>Guests<select className="field mt-1" value={stay.guestCount} onChange={e => setStay({...stay,guestCount:Number(e.target.value)})}>
          {Array.from({length:resort.capacity.maximum},(_,i) => <option key={i}>{i+1}</option>)}
        </select></label>
        {extras.map(([key,label]) => <label key={key}>{label}<select className="field mt-1" value={stay[key]} onChange={e => setStay({...stay,[key]:Number(e.target.value)})}>
          {Array.from({length:resort.addons[key].max+1},(_,i) => <option key={i} value={i}>{i || "None"}</option>)}
        </select></label>)}
        <label className="sm:col-span-2">Special requests<textarea name="notes" className="field mt-1" maxLength={500}/></label>
      </div>
      <aside className="panel min-w-0 space-y-4 xl:sticky xl:top-6">
        <h2 className="heading">Booking summary</h2>
        {price && <>
          <p className="muted">{manila(price.snapshot.check_in)} to {manila(price.snapshot.check_out)} · Manila</p>
          <p className="line">Base rate <span>{pesos(price.snapshot.base_rate_centavos)}</span></p>
          {price.lines.map(l => <p className="line" key={l.addon_key}>{l.addon_name} × {l.quantity}<span>{pesos(l.quantity*l.unit_price_centavos)}</span></p>)}
          <strong className="line border-t pt-3">Total <span>{pesos(price.total)}</span></strong>
          <p className="line">Deposit <span>{pesos(price.downpayment)}</span></p>
        </>}
        <label className="block">Payment method<select name="method" className="field mt-1">
          <option value="cash">Cash</option><option value="gcash">GCash</option><option value="bank_transfer">Bank transfer</option>
        </select></label>
        <p className="muted">Record payments separately in booking details after receiving funds.</p>
        {error && <p className="text-sm text-(--danger)" role="alert">{error}</p>}
        <button className="cta w-full" disabled={!price}>{busy ? "Saving…" : "Review booking"}</button>
      </aside>
    </fieldset>
    {review && price && <Confirmation title="Confirm this booking?" action="Confirm booking" onBack={() => setReview(undefined)} onConfirm={save}>
      <p className="wrap-anywhere">{review.guestName} · {review.guestCount} guests · {price.snapshot.package_name}</p>
      <p>{manila(price.snapshot.check_in)} to {manila(price.snapshot.check_out)} · Manila</p>
      <strong>{pesos(price.total)} · Unpaid</strong>
      <p>This reserves the dates immediately.</p>
    </Confirmation>}
  </form>;
}
