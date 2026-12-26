import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { House, CalendarDays, Ticket, UserRound, ReceiptText } from "lucide-react";
import { Brand } from "@/components/shared/brand";
import { DemoEntry } from "@/components/shared/demo-entry";
import { AccountMenu } from "@/components/shared/account-menu";
import { demoMode } from "@/lib/booking-scope";
import { currentSession } from "@/lib/session";
import { ResortHero } from "@/components/guest/resort-hero";
import { Reservation } from "@/components/guest/reservation";
import { localDate } from "@/lib/dates";

async function Booking() {
  await connection();
  const account = demoMode() ? undefined : (await currentSession())?.email ?? null;
  return <Reservation account={account} initialMonth={localDate(new Date()).slice(0, 7)} />;
}

export default function Home() {
  return <div className="resort-home pb-24 md:pb-0" id="home">
    <header className="wrap line absolute inset-x-0 top-0 z-10 min-h-16 py-2 text-white md:min-h-21">
      <Brand />
      <nav aria-label="Booking" className="hidden gap-4 text-[13px] font-medium md:flex lg:gap-9 lg:text-sm">
        <a href="#villa">The villa</a><a href="#stays">Stay options</a><a href="#dates">Availability</a><Link href="/booking" prefetch={false}>My bookings</Link>
      </nav>
      {demoMode() ? <DemoEntry /> : <Suspense fallback={null}><AccountMenu/></Suspense>}
    </header>
    <main>
      <div className="wrap booking-content">
        <Suspense fallback={<div role="status" className="landing">
          <span className="sr-only">Loading stays…</span>
          <ResortHero/>
          <div className="wrap surface relative h-68 motion-safe:animate-pulse lg:h-26"/>
        </div>}><Booking /></Suspense>
      </div>
    </main>
    <nav aria-label="Reservation shortcuts" className="mobile-dock">
      <a href="#home"><House size={20}/>Home</a>
      <a href="#stays"><Ticket size={20}/>Stays</a>
      <a href="#dates" aria-label="Choose dates" className="bg-primary"><CalendarDays size={22}/></a>
      <Link href="/booking" prefetch={false}><UserRound size={20}/>Bookings</Link>
      <a href="#stay-summary"><ReceiptText size={20}/>Summary</a>
    </nav>
    <footer className="wrap line muted flex-wrap border-t py-7">
      <Brand />{!demoMode() && <Link href="/login?next=admin" className="underline">Staff sign in</Link>}<span>Fictional resort demo by Alipato Solutions. No real bookings or payments.</span>
    </footer>
  </div>;
}
