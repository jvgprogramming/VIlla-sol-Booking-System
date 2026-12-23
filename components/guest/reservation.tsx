"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { Waves, CookingPot, MicVocal, Car, Wifi, ArrowRight, Check, Moon, Sun, Sunset, CalendarDays, UsersRound, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { resort } from "@/config/resort.config";
import { pesos, manila } from "@/lib/display";
import { formatMobile, guestEmail, guestMobile } from "@/lib/guest-contact";
import { quote } from "@/services/pricing.service";
import { submitBooking } from "@/actions/booking.actions";
import { Confirmation } from "@/components/shared/confirmation";
import { LoginForm } from "@/app/login/form";
import { TransactionTotals } from "@/components/shared/transaction-totals";
import { Availability, useAvailability } from "./availability";

type Details = {
  guestName: string; guestEmail: string; guestPhone: string; specialRequests: string;
  paymentMethod: "gcash" | "bank_transfer"; fictionalData: boolean;
};
const { packages, capacity, addons } = resort;
const optional = [["mattress","Extra mattress"], ["videoke","Videoke"], ["grill","Grill"]] as const;

export function Reservation({ initialMonth, account }: { initialMonth: string; account?: string | null }) {
  const router = useRouter();
  const login = useRef<HTMLDialogElement>(null);
  const [stay, setStay] = useState<typeof packages[number]>(packages[0]);
  const [month, setMonth] = useState(initialMonth);
  const tickets = useRef<HTMLDivElement>(null);
  const [date, select] = useState("");
  const [counts, setCounts] = useState({ guestCount: capacity.included as number, mattress: 0, videoke: 0, grill: 0 });
  const [upload, setUpload] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const request = useRef("");
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const [saved, setSaved] = useState(false);
  const { register, handleSubmit, setValue, formState: { isSubmitting, errors } } = useForm<Details>({
    defaultValues: { guestName: "Sofia Reyes", guestEmail: account ?? "sofia@example.com", paymentMethod: "gcash" },
  });
  useEffect(() => {
    if (account) setValue("guestEmail", account, { shouldValidate: true });
  }, [account, setValue]);
  const phone = register("guestPhone", {
    validate: value => !value || guestMobile.safeParse(value).success || "Enter 11 digits starting with 09.",
  });
  const result = useAvailability(month, stay.key);
  const available = result?.days?.some(d => d.date === date && d.status === "available");
  const options = { ...counts, packageKey: stay.key, date: date || month + "-01" };
  const price = quote(options);
  const busy = isSubmitting || saved;
  function chooseStay(next: typeof stay) {
    if (next.key === stay.key) return;
    setStay(next);
    // Keep the chosen ticket visible when the package changes from the dropdown.
    const strip = tickets.current;
    if (strip && strip.scrollWidth > strip.clientWidth) {
      const card = strip.children[packages.indexOf(next)] as HTMLElement;
      strip.scrollTo({ left: card.offsetLeft - (strip.children[0] as HTMLElement).offsetLeft });
    }
    select("");
    setError("");
  }

  async function send(details: Details) {
    if (busy) return;
    setError("");
    if (!available || !details.fictionalData) return setError("Choose an available date and confirm fictional data.");
    const receipt = upload ? file.current?.files?.[0] : "sample";
    if (!receipt || (receipt !== "sample" && receipt.size > 2097152)) return setError("Choose a receipt up to 2 MiB.");
    try {
      request.current ||= crypto.randomUUID();
      const response = await submitBooking({
        ...details, ...options, guestPhone: details.guestPhone || undefined,
        fictionalData: true, requestId: request.current,
      }, receipt);
      if (!response.ok) return setError(response.message);
      setSaved(true);
      toast.success("Booking request saved");
      router.push("/booking/success/" + response.data.reference_id);
    } catch {
      setError("Unable to confirm submission. Retry with the same details.");
    }
  }
  return <>
    {account === null && <dialog ref={login} aria-label="Sign in to book" className="panel">
      <LoginForm next="inline"/>
      <button type="button" className="control mt-3" onClick={() => login.current?.close()}>Back to booking</button>
    </dialog>}
    <form onSubmit={event => {
      if (account === null) {
        event.preventDefault();
        login.current?.showModal();
      } else void handleSubmit(() => setReview(true))(event);
    }} autoComplete="off">
    <fieldset disabled={busy} className="min-w-0 pb-10">
      <section className="quick-card" aria-label="Plan your stay">
        <div className="col-span-2 px-1 pb-1 lg:col-span-1 lg:pb-0">
          <h2 className="text-xl font-semibold tracking-tight">Plan your stay</h2>
          <p className="mt-1 text-xs text-muted-foreground">Private pool · Up to {capacity.maximum} guests</p>
        </div>
        <label className="quick-field col-span-2 lg:col-span-1">
          <small>Stay package</small>
          <span className="line">{stay.name}<ChevronDown size={17}/></span>
          <select aria-label="Stay package" value={stay.key} onChange={e => chooseStay(packages.find(p => p.key === e.target.value)!)}>
            {packages.map(p => <option key={p.key} value={p.key}>{p.name}</option>)}
          </select>
        </label>
        <a href="#dates" className="quick-field"><small>Arrival</small>
          <span className="line gap-1">{date ? manila(price.snapshot.check_in, "MMM d, yy") : "Select date"}<CalendarDays size={16}/></span>
        </a>
        <label className="quick-field"><small>Guests</small>
          <span className="line gap-1">{counts.guestCount} {counts.guestCount === 1 ? "guest" : "guests"}<ChevronDown size={17}/></span>
          <select aria-label="Guests" value={counts.guestCount} onChange={e => setCounts({ ...counts, guestCount: Number(e.target.value) })}>
            {Array.from({length: capacity.maximum}, (_,i) => <option key={i} value={i+1}>{i+1}</option>)}
          </select>
        </label>
        <a className="cta col-span-2 mt-1 min-h-12 lg:col-span-1 lg:mt-0 lg:min-h-14 lg:px-3" href={available ? "#extras" : "#dates"}>
          {available ? "Continue with this stay" : "Check availability"}<ArrowRight size={17}/>
        </a>
      </section>
      <section id="stays" className="min-w-0 mt-4 md:mt-10">
        <div className="line mb-1 md:mb-3"><h2 className="heading">Stay options</h2><a href="#dates" className="py-2 text-sm font-medium text-primary">View calendar</a></div>
        <div ref={tickets} className="-mx-4 ticket-strip grid snap-x snap-proximity scroll-px-4 auto-cols-[85%] grid-flow-col gap-4 overflow-x-auto px-4 py-2 sm:auto-cols-[48%] lg:mx-0 lg:grid-flow-row lg:grid-cols-3 lg:overflow-visible lg:px-0">
          {packages.map((p,i) => {
            const Icon = [Sun, Moon, Sunset][i] ?? Sun;
            const active = p.key === stay.key;
            return <button key={p.key} type="button" aria-pressed={active} onClick={() => chooseStay(p)}
              className={"ticket " + (active ? "ring-2 ring-primary" : "hover:ring-1 hover:ring-primary")}>
              <span className="flex items-center gap-3 px-4 pt-4 font-semibold sm:px-5 sm:pt-5 tracking-tight sm:text-lg">
                <span className="grid size-10 place-items-center rounded-full bg-accent text-primary"><Icon size={21}/></span>
                {p.name}
              </span>
              <span className="flex items-center gap-3 px-4 py-3 sm:px-5 sm:py-5">
                <span><span className="block text-xs text-primary">Check-in</span><strong className="text-lg font-semibold">{p.start}</strong></span>
                <span className="relative grid grow place-items-center before:absolute before:w-full before:border-t before:border-dashed before:border-primary/50">
                  <span className="relative grid size-7 place-items-center rounded-full bg-primary text-white"><Waves size={15}/></span>
                </span>
                <span className="text-right"><span className="block text-xs text-primary">Check-out</span><strong className="text-lg font-semibold">{p.end}</strong></span>
              </span>
              <span className="perforation"/>
              <span className="line px-4 py-3 sm:px-5 sm:py-4">
                <span><span className="block text-xl font-semibold tracking-tight text-primary">{pesos(p.rate)}</span>
                  <span className="text-xs text-muted-foreground">per stay</span></span>
                <span className={"inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap text-white sm:px-4 sm:text-sm " + (active ? "bg-primary" : "bg-black")}>
                  {active && <Check className="stay-check" size={15}/>}{active ? "Selected" : "Choose stay"}
                </span>
              </span>
              <span className="grid grid-cols-2 divide-x divide-white/30 bg-primary py-2 text-sm sm:py-3 font-medium text-white">
                <span className="px-4 sm:px-5"><span className="block text-xs font-normal">Included</span>{capacity.included} guests</span>
                <span className="px-4 sm:px-5"><span className="block text-xs font-normal">Departure</span>{p.nights ? "Next day" : "Same day"}</span>
              </span>
            </button>;
          })}
        </div>
      </section>
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-3 py-6 text-[13px] sm:justify-evenly sm:py-8 sm:text-sm">
        {resort.amenities.map((item,i) => {
          const Icon = [Waves, CookingPot, MicVocal, Car, Wifi][i] ?? Sun;
          return <li className="flex items-center gap-2" key={item}><Icon className="size-5 text-primary" strokeWidth={1.6}/>{item}</li>;
        })}
      </ul>
      <div className="booking-grid">
        <section id="dates">
          <Step number={1}>Select your arrival</Step>
          <Availability month={month} min={initialMonth} selected={date} days={result?.days} error={result?.error}
            onMonth={value => { setMonth(value); select(""); setError(""); }} onSelect={value => { select(value); setError(""); }} />
        </section>
        <section id="extras">
          <Step number={2}>Guests & extras</Step>
          <div className="panel flex flex-col justify-between gap-4">
            <a href="#home" className="line rounded-2xl bg-accent p-4 text-sm font-medium text-primary">
              <span className="flex items-center gap-2"><UsersRound size={18}/>{counts.guestCount} {counts.guestCount === 1 ? "guest" : "guests"}</span>Change
            </a>
            <p className="muted">Includes {capacity.included} guests. Add up to {capacity.maximum - capacity.included} more at {pesos(addons.extraGuest.rate)} each.</p>
            {optional.map(([key,label]) => {
              const max = addons[key].max;
              return <label className="line" key={key}><span className="font-medium">{label}<span className="muted block font-normal">
                {pesos(addons[key].rate) + (max > 1 ? " each" : "")}</span></span>
                <select aria-label={label} value={counts[key]} className="field w-20 shrink-0 py-2 text-center tabular-nums"
                  onChange={e => setCounts({ ...counts, [key]: Number(e.target.value) })}>
                  {Array.from({ length: max + 1 }, (_,i) => <option key={i}>{i}</option>)}
                </select>
              </label>;
            })}
          </div>
        </section>
      </div>
      <div className="booking-grid mt-4 items-start sm:mt-6">
        <div className="panel portal-stack">
          <section id="details" className="space-y-4">
            <Step number={3}>Guest details</Step>
            {account === null && <button type="button" onClick={() => login.current?.showModal()} className="control">Sign in to book</button>}
            <p className="muted">Use fictional guest and payment details for testing.</p>
            <div className="grid items-end gap-4 sm:grid-cols-2">
              <label>Fictional name<input className="field mt-1.5" required minLength={2} maxLength={100} {...register("guestName")} /></label>
              <label>Mobile number (optional)
                <input className="field mt-1.5 tabular-nums" placeholder="09XX XXX XXXX" type="tel" inputMode="numeric"
                  aria-invalid={!!errors.guestPhone} aria-describedby={errors.guestPhone ? "phone-error" : undefined}
                  {...phone} onChange={event => {
                    const input = event.currentTarget;
                    const before = input.value.slice(0, input.selectionStart ?? input.value.length);
                    // Keep the caret next to the edited digit when separators move.
                    const caret = formatMobile(before).length;
                    input.value = formatMobile(input.value);
                    input.setSelectionRange(caret, caret);
                    void phone.onChange(event);
                  }}/>
              </label>
            </div>
            {errors.guestPhone && <p id="phone-error" role="alert" className="text-sm text-red-800">{errors.guestPhone.message}</p>}
            <label className="block">Email address
              <input className="field mt-1.5" required type="email" maxLength={254} placeholder="name@example.com"
                aria-invalid={!!errors.guestEmail} aria-describedby={errors.guestEmail ? "email-error" : undefined}
                {...register("guestEmail", { validate: value => guestEmail.safeParse(value).success || "Enter a complete email address, such as name@example.com." })}
                readOnly={!!account}/>
            </label>
            {errors.guestEmail && <p id="email-error" role="alert" className="text-sm text-red-800">{errors.guestEmail.message}</p>}
            <label className="block">Special requests (optional)<textarea className="field mt-1.5" maxLength={500} {...register("specialRequests")} /></label>
          </section>
          <section className="space-y-4 border-t pt-4 sm:pt-6">
            <Step number={4}>Demo deposit</Step>
            <p className="muted">No payment is required. Never send funds or upload a real receipt.</p>
            <label className="block">Payment method<select className="field mt-1.5" {...register("paymentMethod")}>
              <option value="gcash">GCash</option><option value="bank_transfer">Bank transfer</option>
            </select></label>
            <label className="block">Receipt<select aria-label="Receipt" className="field mt-1.5" value={upload ? "file" : "sample"} onChange={e => { setUpload(e.target.value === "file"); setError(""); }}>
              <option value="sample">Use sample DEMO receipt</option><option value="file">Upload fictional receipt</option>
            </select></label>
            {upload && <label className="block">JPEG, PNG or WebP · Up to 2 MiB<input ref={file} className="field mt-1.5 file:mr-2 file:font-medium" type="file" required accept="image/jpeg,image/png,image/webp" onChange={() => setError("")} /></label>}
            <label className="flex min-h-11 items-start gap-3 pt-2"><input className="mt-0.5 size-5 shrink-0" required type="checkbox" {...register("fictionalData")}/> I confirm all details and receipts are fictional.</label>
          </section>
        </div>
        <aside id="stay-summary" className="stay-ledger panel space-y-4 tabular-nums lg:sticky lg:top-6" aria-label="Booking summary">
          <div className="line"><h2 className="heading">Your stay</h2><CalendarDays className="text-primary"/></div>
          <div className="stay-itinerary"><p className="font-semibold">{stay.name} · {counts.guestCount} {counts.guestCount === 1 ? "guest" : "guests"}</p>
            {available ? <p className="muted mt-1">Arrival · {manila(price.snapshot.check_in)}<br/>Departure · {manila(price.snapshot.check_out)}<br/>Manila time</p> :
              <a className="mt-1 inline-block text-sm underline underline-offset-4" href="#dates">Choose an available arrival date</a>}</div>
          <div className="line"><span>Base rate</span>{pesos(stay.rate)}</div>
          {price.lines.map(l => <div key={l.addon_key} className="line"><span>{l.addon_name} × {l.quantity}</span>{pesos(l.quantity * l.unit_price_centavos)}</div>)}
          <TransactionTotals total={price.total} deposit={price.downpayment}/>
          <div className="text-sm text-muted-foreground">
            {error ? <p role="alert" className="text-red-800">{error}</p> : "Your time slot stays open until the booking is approved."}
          </div>
          {account === null ? <button type="button" onClick={() => login.current?.showModal()} className="cta min-h-13 w-full">Sign in to book<ArrowRight size={17}/></button> :
            <button aria-busy={isSubmitting} disabled={!available || busy} className="cta min-h-13 w-full" type="submit">{saved ? "Request saved" : busy ? "Saving request…" : "Submit booking request"}<ArrowRight size={17}/></button>}
        </aside>
      </div>
    </fieldset>
    {review && <Confirmation title="Review your booking" action="Send booking request"
      disabled={!available || busy} onBack={() => setReview(false)}
      onConfirm={() => { setReview(false); void handleSubmit(send)(); }}>
      <p className="text-muted-foreground">{stay.name} · {counts.guestCount} {counts.guestCount === 1 ? "guest" : "guests"} · Manila time</p>
      <dl className="review-lines">
        <dt>Arrival</dt><dd>{manila(price.snapshot.check_in)}</dd>
        <dt>Departure</dt><dd>{manila(price.snapshot.check_out)}</dd>
      </dl>
      <dl className="review-lines">
        <dt>50% deposit</dt><dd>{pesos(price.downpayment)}</dd>
        <dt>Balance after deposit</dt><dd>{pesos(price.total - price.downpayment)}</dd>
        <dt className="review-total">Total</dt><dd className="review-total">{pesos(price.total)}</dd>
      </dl>
      {available ? <p className="text-muted-foreground">Dates are reserved only after approval. No payment is taken in this demo.</p>
        : <p role="alert">Availability changed. Go back and check your date.</p>}
    </Confirmation>}
  </form></>;
}

function Step({ number, children }: { number: number; children: string }) {
  return <div className="step"><span aria-hidden="true">{number}</span><h2 className="heading">{children}</h2></div>;
}
