import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CalendarDays, ChevronRight, UsersRound, Plus } from "lucide-react";
import { PasswordForm } from "@/app/login/form";
import { currentSession } from "@/lib/session";
import { AccountMenu } from "@/components/shared/account-menu";
import { Brand } from "@/components/shared/brand";
import { bookings, type Booking } from "@/repositories/booking-view.repository";
import { manila, pesos } from "@/lib/display";
import { activityState } from "@/lib/booking-activity";

function Stay({ booking: b }: { booking: Booking }) {
  return <Link href={"/booking/success/" + b.reference_id} prefetch={false}
    className="panel block space-y-4 hover:ring-1 hover:ring-primary">
    <div className="line flex-wrap">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent text-primary"><CalendarDays size={21}/></span>
        <div>
          <h3 className="font-semibold">{b.package_name}</h3>
          <p className="muted">{b.reference_id}</p>
        </div>
      </div>
      <span className={"chip " + b.status}>{b.status}</span>
    </div>
    <div className="grid grid-cols-2 gap-4 text-sm">
      <div><p className="muted">Arrival</p>{manila(b.check_in)}</div>
      <div><p className="muted">Departure</p>{manila(b.check_out)}</div>
    </div>
    {activityState(b).request && <p className="text-sm font-medium text-primary">Date change requested</p>}
    <div className="line flex-wrap border-t pt-4 text-sm">
      <span className="flex items-center gap-2"><UsersRound size={16}/>{b.guest_count} {b.guest_count === 1 ? "guest" : "guests"}</span>
      <span className="flex items-center gap-2 font-semibold">{pesos(b.total_amount_centavos)}<ChevronRight size={17}/></span>
    </div>
  </Link>;
}

async function PersonalBookings() {
  const session = await currentSession();
  if (!session) redirect("/login?next=/booking");
  const rows = await bookings(session.id, undefined, session.userId);
  const active = (b: Booking) => b.status === "pending" || b.status === "confirmed";
  const groups = [
    { label: "Requests and stays", rows: rows.filter(active).sort((a, b) => +a.check_in - +b.check_in) },
    { label: "Past and cancelled", rows: rows.filter(b => !active(b)) },
  ];
  return <>
    <header className="line flex-wrap border-b pb-5">
      <Link href="/" aria-label="Back to Villa Sol"><Brand/></Link>
      <AccountMenu/>
    </header>
    <div className="line flex-wrap gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-tight">My bookings</h1>
        <p className="muted mt-1 wrap-anywhere">{session.name && <strong>{session.name} &middot; </strong>}{session.email}</p>
      </div>
      <Link className="cta bg-primary" href="/#stays"><Plus size={18}/>Plan a stay</Link>
    </div>
    {!rows.length && <div className="panel py-12 text-center">
      <CalendarDays className="mx-auto mb-4 text-primary" size={32}/>
      <h2 className="text-lg font-semibold">No bookings yet.</h2>
      <p className="muted mt-1">Your stay requests and confirmations will appear here.</p>
      <Link href="/#dates" className="control mt-5">Check availability</Link>
    </div>}
    {groups.map(group => group.rows.length > 0 && <section key={group.label} className="space-y-3">
      <h2 className="font-semibold">{group.label} ({group.rows.length})</h2>
      {group.rows.map(b => <Stay key={b.id} booking={b}/>)}
    </section>)}
    {!!rows.length && <p className="muted">All times are local to Villa Sol (Manila).</p>}
    {session?.userId && <details className="panel">
      <summary className="cursor-pointer font-semibold">Change password</summary>
      <PasswordForm/>
    </details>}
  </>;
}

export default function MyBookings() {
  return <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
    <Suspense fallback={<p role="status">Loading bookings...</p>}><PersonalBookings/></Suspense>
  </main>;
}
