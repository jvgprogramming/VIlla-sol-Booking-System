import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { House, CalendarDays, Ticket, UserRound, ReceiptText } from "lucide-react";
import { Brand } from "@/components/shared/brand";
import { AuthLink } from "@/app/login/dialog";
import { AccountMenu } from "@/components/shared/account-menu";
import { currentSession } from "@/lib/session";
import { VillaIntro } from "@/components/guest/villa-intro";
import { VillaGallery } from "@/components/guest/villa-gallery";
import { ResortHero } from "@/components/guest/resort-hero";
import { Reservation } from "@/components/guest/reservation";
import { localDate } from "@/lib/dates";

async function Booking() {
  await connection();
  const session = await currentSession();
  const account = session?.email ?? null;
  return <Reservation guestName={session?.name} account={account} initialMonth={localDate(new Date()).slice(0, 7)} />;
}

async function BookingShortcut({ mobile = false }: { mobile?: boolean }) {
  const signedIn = !!(await currentSession());
  if (!signedIn) return mobile ? <AuthLink mode="guest"><UserRound size={20}/>Sign in</AuthLink> : null;
  return <Link href="/booking" prefetch={false}>
    {mobile && <UserRound size={20}/>}
    {mobile ? "Bookings" : "My bookings"}
  </Link>;
}

async function StaffLinks() {
  const session = await currentSession();
  if (session && session.role !== "guest") return <Link href="/admin" className="underline">Admin dashboard</Link>;
  return <div className="flex gap-4">
    {session ? <Link href="/admin/login" className="underline">Staff sign in</Link> :
      <AuthLink mode="staff" className="underline">Staff sign in</AuthLink>}
    {session ? <Link href="/admin/signup" className="underline">Staff sign up</Link> :
      <AuthLink mode="staffSignup" className="underline">Staff sign up</AuthLink>}
  </div>;
}

export default function Home() {
  return <div className="resort-home pb-24 md:pb-0" id="home">
    <header className="wrap line absolute inset-x-0 top-0 z-10 min-h-16 py-2 text-white md:min-h-21">
      <Brand />
      <nav aria-label="Booking" className="hidden gap-3 text-[13px] font-medium md:flex lg:gap-9 lg:text-sm">
        <a href="#villa">The villa</a><a href="#stays">Stay options</a><a href="#dates">Availability</a><Suspense fallback={null}><BookingShortcut/></Suspense>
      </nav>
      <Suspense fallback={null}><AccountMenu/></Suspense>
    </header>
    <main>
      <div className="landing"><ResortHero/></div>
      <VillaIntro/>
      <div className="wrap">
        <VillaGallery/>
      </div>
      <div className="wrap" id="reservation">
        <Suspense fallback={<div role="status" className="quick-card quick-placeholder">
          <span className="sr-only">Loading stays…</span>
        </div>}><Booking /></Suspense>
      </div>
    </main>
    <nav aria-label="Reservation shortcuts" className="mobile-dock">
      <a href="#home"><House size={20}/>Home</a>
      <a href="#stays"><Ticket size={20}/>Stays</a>
      <a href="#dates" aria-label="Choose dates" className="bg-primary"><CalendarDays size={22}/></a>
      <Suspense fallback={<span className="size-12"/>}><BookingShortcut mobile/></Suspense>
      <a href="#stay-summary"><ReceiptText size={20}/>Summary</a>
    </nav>
    <footer className="wrap line muted flex-wrap border-t py-7">
      <Brand /><Suspense fallback={null}><StaffLinks/></Suspense><span>Villa Sol · Tagaytay</span>
    </footer>
  </div>;
}
