import { manila } from "@/lib/display";
import { useState } from "react";
import Image from "next/image";
import type { Booking } from "@/repositories/booking-view.repository";
import type { Change } from "@/validations/booking.schema";
import { BookingActions } from "@/components/shared/booking-actions";
import { Summary } from "@/components/shared/summary";

function Receipt({ id }: { id: string }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  return <div className="relative grid aspect-square max-h-[40dvh] w-full place-items-center rounded-lg border bg-background" aria-busy={state === "loading"}>
    {state === "loading" && <span role="status" className="muted motion-safe:animate-pulse">Loading receipt…</span>}
    {state === "error" ?
      <button className="control" onClick={() => { setState("loading"); setRetry(n => n + 1); }}>Receipt unavailable · Retry</button> :
      <Image key={retry} unoptimized src={"/api/receipts/" + id + "?retry=" + retry} fill
        alt="Deposit receipt" className={"preview-image rounded-lg object-contain " + (state === "ready" ? "opacity-100" : "opacity-0")}
        onLoad={() => setState("ready")} onError={() => setState("error")} />}
  </div>;
}

type Props = { onSaved: () => void; proposed?: string; booking: Booking; busy: boolean; mutate: (action: Change, id: string) => void };

export default function BookingDetails({ booking, busy, mutate, proposed, onSaved }: Props) {
  return <div className="grid gap-4 sm:gap-6 md:grid-cols-2"><div className="min-w-0 space-y-4">
        <div className="line flex-wrap"><strong className="wrap-anywhere">{booking.guest_name}</strong><span className={"chip " + booking.status}>{booking.status}</span></div>
        <p className="muted wrap-anywhere">{booking.guest_email} {booking.guest_phone}</p>
        {booking.special_requests && <p className="wrap-anywhere">{booking.special_requests}</p>}
        <Summary booking={booking}/>
        <BookingActions key={booking.revision} booking={booking} admin proposed={proposed} onSaved={onSaved}/>
        </div><div className="min-w-0 space-y-4">
        <p className="font-semibold capitalize">{booking.source} booking</p>
        {booking.source === "online" && <><p className="font-semibold">Deposit receipt</p><Receipt key={booking.id} id={booking.id}/></>}
        {booking.arrived_at && <p>Checked in · {manila(booking.arrived_at)}</p>}
        {booking.departed_at && <p>Checked out · {manila(booking.departed_at)}</p>}
        {booking.no_show_at && <p>No-show recorded · {manila(booking.no_show_at)}</p>}
        <div className="flex flex-wrap gap-2">
          {booking.status === "pending" && <button className="cta" disabled={busy} onClick={() => mutate("approve",booking.id)}>Approve booking</button>}
          {booking.status === "confirmed" && !booking.upcoming && !booking.arrived_at && <>
            {!booking.can_complete && <button className="cta" disabled={busy} onClick={() => mutate("arrive",booking.id)}>Check in</button>}
            <button className="control" disabled={busy} onClick={() => mutate("noShow",booking.id)}>Mark no-show</button>
          </>}
          {booking.status === "confirmed" && booking.arrived_at && <button className="cta" disabled={busy} onClick={() => mutate("depart",booking.id)}>Check out</button>}
          {booking.status === "confirmed" && !booking.arrived_at && booking.can_complete && <button className="cta" disabled={busy} onClick={() => mutate("complete",booking.id)}>Complete stay</button>}
          {!booking.arrived_at && ["pending","confirmed"].includes(booking.status) && <button className="control text-(--danger)" disabled={busy} onClick={() => mutate("cancel",booking.id)}>Cancel booking</button>}
        </div>
      </div></div>;
}
