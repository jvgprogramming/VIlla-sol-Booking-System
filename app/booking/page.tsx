import Link from "next/link";
import { Suspense } from "react";
import { currentSession } from "@/lib/session";
import { demoMode } from "@/lib/booking-scope";
import { redirect } from "next/navigation";
import { AccountMenu } from "@/components/shared/account-menu";
import { bookings } from "@/repositories/booking-view.repository";
import { manila } from "@/lib/display";
import { activityState } from "@/lib/booking-activity";

async function List() {
  const session = await currentSession();
  if (!session && !demoMode()) redirect("/login");
  const rows = session ? await bookings(session.id, undefined, session.userId) : [];
  if (!rows.length) return <p className="panel">No bookings yet. <Link className="underline" href="/">Plan your stay</Link></p>;
  return rows.map(b => <Link key={b.id} href={"/booking/success/" + b.reference_id} prefetch={false}
    className="panel block space-y-2 hover:ring-1 hover:ring-primary">
    <div className="line flex-wrap"><strong>{b.package_name}</strong><span className={"chip " + b.status}>{b.status}</span></div>
    <p>{manila(b.check_in)} · Manila</p>
    <p className="muted wrap-anywhere">{b.reference_id} · {b.guest_name}</p>
    {activityState(b).request && <p className="text-sm font-medium text-primary">Date change requested</p>}
  </Link>);
}

export default function MyBookings() {
  return <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
    <Link className="control" href="/">Back to Villa Sol</Link>
    <h1 className="heading">My bookings</h1>
    {demoMode() ? <p className="muted">This private demo includes sample stays. Records expire with your 24-hour session.</p> :
      <Suspense fallback={null}><AccountMenu/></Suspense>}
    <Suspense fallback={<p role="status">Loading bookings…</p>}><List/></Suspense>
  </main>;
}
