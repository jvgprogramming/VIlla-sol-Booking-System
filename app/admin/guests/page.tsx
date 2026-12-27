import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PasswordForm } from "@/app/login/form";
import { currentSession } from "@/lib/session";
import { guestAccounts } from "@/repositories/guest.repository";
import { manila } from "@/lib/display";

type Props = { searchParams: Promise<{ q?: string }> };

async function Guests({ searchParams }: Props) {
  const session = await currentSession();
  if (!session || session.role === "guest") redirect("/admin/login");
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 254) : "";
  const guests = await guestAccounts(search);
  return <div className="portal-stack py-6">
    <h1 className="heading">Guest accounts</h1>
    <form className="flex max-w-xl gap-2">
      <input className="field" name="q" aria-label="Find a guest" placeholder="Search by name or email" defaultValue={search} maxLength={254}/>
      <button type="submit" className="cta">Search</button>
    </form>
    {guests.length === 0 && <p>No guest accounts found.</p>}
    {guests.length > 50 && <p className="muted">Showing the 50 most recent matches. Refine your search to see others.</p>}
    {guests.slice(0, 50).map(guest => <details key={guest.id} className="panel">
      <summary className="cursor-pointer wrap-anywhere"><strong>{guest.name || "Guest"}</strong> &middot; {guest.email}</summary>
      <h2 className="mt-5 font-semibold">Booking history</h2>
      {!guest.history.length && <p className="muted">No bookings yet.</p>}
      {guest.history.map(row => <p key={row.reference} className="border-b py-2 text-sm">
        {row.reference} &middot; {row.package} &middot; {manila(new Date(row.checkIn))} &middot; {row.status}
      </p>)}
      {guest.requesting ? <p className="muted mt-4">Password resets are paused during staff access review.</p> : <PasswordForm guestId={guest.id}/>}
    </details>)}
  </div>;
}

export default function Page(props: Props) {
  return <Suspense fallback={<p role="status">Loading guests...</p>}><Guests {...props}/></Suspense>;
}
