import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { currentSession } from "@/lib/session";
import { demoMode } from "@/lib/booking-scope";
import { redirect } from "next/navigation";
import { bookings } from "@/repositories/booking-view.repository";
import { BookingActions } from "@/components/shared/booking-actions";
import { BookingTools } from "@/components/guest/booking-tools";
import { activityState } from "@/lib/booking-activity";
import { manila } from "@/lib/display";
import { Summary } from "@/components/shared/summary";
import { Brand } from "@/components/shared/brand";

type Props = { params: Promise<{ referenceId: string }> };

async function Confirmation({ params }: Props) {
  const session = await currentSession();
  const { referenceId } = await params;
  if (!session && !demoMode()) redirect("/login");
  const [booking] = session ? await bookings(session.id, referenceId, session.userId) : [];
  if (!booking) return <h1 className="heading">{demoMode() ? "This reservation is unavailable in your current demo." : "Booking unavailable for this account."}</h1>;
  const { changes, payments, version } = activityState(booking);
  const booked = booking.status === "confirmed" || booking.status === "completed";
  return <>
    <div className="line flex-wrap border-b pb-4"><h1 className="heading">{booked ? "Booking confirmation" : "Booking summary"}</h1><strong>{booking.reference_id}</strong></div>
    <p className={"chip " + booking.status}>{booking.status === "pending" ? "Pending — Awaiting Approval" : booking.status}</p>
    <p className="wrap-anywhere font-semibold">{booking.guest_name}</p>
    {booked && <p className="text-sm font-medium text-primary">Your stay is {booking.status}. Confirmation version {version}.</p>}
    <Summary booking={booking} />
    <p className="muted">DEMO · No real payment. Status as of {manila(new Date())} Manila. Check the latest version before arrival.</p>
    <BookingTools printable={booked || !!payments.length}/>
    <BookingActions key={booking.revision} booking={booking}/>
    {changes.length > 0 && <details className="text-sm print:hidden">
      <summary className="cursor-pointer font-medium">Date change history</summary>
      {changes.map(c => <p key={c.id} className="mt-2 wrap-anywhere">
        {{request:"Requested", withdraw:"Withdrawn", decline:"Declined", accept:"Approved", move:"Moved",deposit:"",balance:""}[c.kind]}
        {" · "}{c.previous_date} → {c.proposed_date}{c.note && " · " + c.note}
      </p>)}
    </details>}
    {booking.status === "pending" && <p className="muted border-t pt-4">Your request is saved. The slot stays open until staff approval.</p>}
  </>;
}

export default function Success(props: Props) {
  return <main className="mx-auto max-w-xl space-y-6 px-4 py-8">
    <div className="line"><Brand /><span className="muted">Fictional demo</span></div>
    <section className="panel space-y-5 border-t-4 border-t-primary"><Suspense fallback="Loading booking…"><Confirmation {...props} /></Suspense></section>
    <div className="line flex-wrap print:hidden"><Link href="/booking" className="control">My bookings</Link><Link href="/" className="control">Back to resort</Link>{demoMode() && <Link href="/admin" prefetch={false} className="cta">Open demo admin <ArrowUpRight size={16}/></Link>}</div>
  </main>;
}
