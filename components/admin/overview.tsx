import Link from "next/link";
import Form from "next/form";
import Image from "next/image";
import { ArrowUpRight, Bell, CalendarCheck, ChevronRight, Clock3, KeyRound, MapPin, Search, Sun, Users, Waves } from "lucide-react";
import type { Booking } from "@/repositories/booking-view.repository";
import type { Metrics } from "./workspace";
import { monthTitle, pesos, manila } from "@/lib/display";
import { activityState } from "@/lib/booking-activity";
import { resort } from "@/config/resort.config";
import { BookedRevenue } from "./booked-revenue";

export function DashboardTools({ pending }: { pending: number }) {
  return <>
    <Form role="search" className="sol-search" action="/admin/bookings">
      <input type="search" name="q" placeholder="Search guest or reference" aria-label="Search guest or reference" maxLength={100}/>
      <button aria-label="Search bookings"><Search size={18}/></button>
    </Form>
    <Link className="sol-bell" href="/admin/bookings?status=pending" title="Pending approvals" aria-label={pending + " pending approvals"}>
      <Bell size={21}/>{pending > 0 && <i/>}
    </Link>
  </>;
}

function Occupancy({ metrics: m }: { metrics: Metrics }) {
  const pct = Math.min(100, Math.max(0,m.occupancyPercent));
  return <section className="sol-tile sol-gauge">
    <h2>Occupancy rate</h2>
    <p className="sol-caption">{monthTitle(m.month)}</p>
    <div className="sol-meter">
      <svg viewBox="0 0 200 110" aria-hidden="true">
        <defs><linearGradient id="sol-meter-ink"><stop stopColor="var(--plot-mid)"/><stop offset="1" stopColor="var(--plot)"/></linearGradient></defs>
        <path d="M17 99a83 83 0 0 1 166 0" fill="none" stroke="var(--track)" strokeWidth="27"/>
        <path d="M17 99a83 83 0 0 1 166 0" fill="none" stroke="url(#sol-meter-ink)" strokeWidth="27"
          pathLength="100" strokeDasharray="100" strokeDashoffset={100-pct}/>
        <path d="M4 99h34" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round"
          style={{transformOrigin:"100px 99px",transform:"rotate("+pct*1.8+"deg)"}}/>
      </svg>
      <strong>{Number(pct.toFixed(1))}%</strong>
    </div>
    <p className="sol-caption text-center">{m.occupied_days} of {m.days} days booked</p>
  </section>;
}

type Props = {
  metrics: Metrics; role: string; name: string; email: string; desk: Booking[]; today: string;
  open: (booking: Booking) => void;
};

export function Overview({ metrics: m, role, name, email, desk, today, open }: Props) {
  const inHouse = desk.filter(b => b.arrived_at);
  const guests = inHouse.reduce((n,b) => n+b.guest_count,0);
  const initials = name.split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase();
  const peak = Math.max(1,...m.revenue.map(r => r.booked_centavos));
  const month = monthTitle(m.month);
  const shortDate = manila(new Date(today+"T12:00:00+08:00"),"MMM d");
  return <div className="sol-board">
    <section aria-label="Monthly overview" className="sol-stats">
      <div className="sol-stat sol-tile">
        <div><span>Monthly revenue</span><strong>{pesos(m.booked_centavos)}</strong></div>
        <div className="sol-bars" aria-hidden="true">{m.revenue.map(r =>
          <i key={r.month}><b style={{transform:"scaleY("+r.booked_centavos/peak+")"}}/></i>)}</div>
      </div>
      <Link href={"/admin/calendar?month="+m.month} className="sol-stat sol-tile" title={"Calendar for "+month}>
        <i><CalendarCheck/></i><div><span>Confirmed bookings</span><strong>{m.confirmed}</strong></div>
      </Link>
      <Link href="/admin/bookings?status=pending" className="sol-stat sol-tile" title="Pending across all dates">
        <i><Clock3/></i><div><span>Pending approvals</span><strong>{m.pending}</strong></div>
      </Link>
      <a href="#villa-today" className="sol-stat sol-tile sol-house">
        <div><span>In house now</span><strong>{guests} <small>{guests === 1 ? "guest" : "guests"}</small></strong></div>
        <Waves size={55} strokeWidth={1.1} aria-hidden="true"/>
      </a>
    </section>
    <BookedRevenue metrics={m}/>
    <Occupancy metrics={m}/>
    <section className="sol-tile sol-profile">
      <div className="sol-avatar" aria-hidden="true">{initials}</div>
      <h2>{name}</h2><p className="sol-caption" title={email}>{email}</p>
      <span className="sol-tag capitalize"><KeyRound size={13}/>{role}</span>
      <Link href="/account">My account <ArrowUpRight size={15}/></Link>
    </section>
    <section className="sol-tile sol-villa">
      <Image fill unoptimized src={resort.gallery[1].src} alt={resort.gallery[1].alt} className="object-cover"/>
      <div>
        <span><MapPin size={15}/>{resort.location}</span>
        <h2>{resort.name}</h2>
        <Link href="/admin/new">New booking <ArrowUpRight size={16}/></Link>
      </div>
    </section>
    <section className="sol-tile sol-desk" id="villa-today">
      <div className="line"><h2>Today at the villa</h2><span className="sol-tag"><Sun size={15}/>{shortDate}</span></div>
      {desk.length ? <div className="sol-visits">{desk.map(b =>
        <button key={b.id} onClick={()=>open(b)}>
          <span className="min-w-0"><strong>{b.guest_name}</strong><small>{b.arrived_at ? "Check-out" : "Arrival"} · {manila(b.arrived_at ? b.check_out : b.check_in,"MMM d, h:mm a")}</small></span>
          <span className="ml-auto text-right">{pesos(activityState(b).balance)}<small>Outstanding</small></span>
          <ChevronRight size={16}/>
        </button>)}</div> : <div className="sol-quiet"><Users size={23}/><p>No arrivals, departures or guests in house today.</p></div>}
      <Link className="sol-more" href={"/admin/calendar?month="+today.slice(0,7)}>View calendar <ArrowUpRight size={15}/></Link>
    </section>
  </div>;
}
