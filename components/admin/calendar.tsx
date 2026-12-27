import type { Block } from "@/repositories/operations";
import Link from "next/link";
import FullCalendar from "@fullcalendar/react";
import interactionPlugin from "@fullcalendar/interaction";
import { activityState } from "@/lib/booking-activity";
import dayGridPlugin from "@fullcalendar/daygrid";
import { useMemo } from "react";
import type { Booking } from "@/repositories/booking-view.repository";
import { manila, moveMonth } from "@/lib/display";
import { localDate, shiftDate } from "@/lib/dates";

type Props = { blocks: Block[]; rows: Booking[]; month: string; open: (b: Booking, date?: string) => void };

export default function Calendar({ blocks, rows, month, open }: Props) {
  const nextMonth = moveMonth(month, 1);
  const stays = useMemo(() => rows.map(b => ({
    b, start: localDate(b.check_in),
    end: shiftDate(localDate(new Date(b.check_out.getTime() - 1)),1),
  })).filter(s => s.start < nextMonth + "-01" && s.end > month + "-01")
    .sort((a,b) => +a.b.check_in - +b.b.check_in), [rows, month, nextMonth]);
  const byId = useMemo(() => new Map(stays.map(({ b }) => [b.id, b])), [stays]);
  return <div className="portal-stack">
    <section className="panel space-y-4">
      <h2 className="heading">Master calendar</h2>
      <p className="muted">Drag an upcoming stay to review a new date, or open it and choose Reschedule.</p>
      {blocks.map(block => <Link key={block.id} href="/admin/maintenance" className="block rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950 wrap-anywhere">
        <strong>Closed · {block.start} through {shiftDate(block.end,-1)}</strong> · {block.reason}
      </Link>)}
      <div className="hidden min-h-[34rem] md:block">
        <FullCalendar key={month} plugins={[dayGridPlugin, interactionPlugin]} initialView="dayGridMonth" initialDate={month + "-01"}
          headerToolbar={false} height="auto" dayMaxEvents={4} fixedWeekCount={false} showNonCurrentDates={false}
          eventDurationEditable={false}
          eventDrop={({ event, revert }) => {
            const booking = byId.get(event.id);
            const date = event.startStr.slice(0, 10);
            // The saved slot stays visible until the server accepts the reviewed move.
            revert();
            if (booking && date) open(booking, date);
          }}
          events={[...blocks.map(b => ({ id: b.id, start: b.start, end: b.end, allDay: true, startEditable: false, title: "Closed", color: "#92400e" })), ...stays.map(({ b, start, end }) => ({
            startEditable: activityState(b).movable && !activityState(b).request, id: b.id, title: b.guest_name, start, end, allDay: true, backgroundColor: "transparent", borderColor: "transparent",
          }))]}
          eventContent={({ event }) => {
            const b = byId.get(event.id);
            if (!b) return <Link href="/admin/maintenance" className="block p-1 text-white">Closed</Link>;
            return <button className={"block w-full rounded p-1.5 text-left text-xs whitespace-normal hover:underline " + b.status}
              onClick={() => open(b)}>
              <strong className="block wrap-anywhere">{b.guest_name}</strong>
              {b.package_name} · {manila(b.check_in,"h:mm a")}<span className="block capitalize">{b.status}</span>
            </button>;
          }}/>
      </div>
      {!stays.length && <p className="muted">No stays this month. <Link className="underline" href="/admin/bookings">View all bookings</Link></p>}
      <div className="space-y-2 md:hidden">
        {stays.map(({ b }) => <button key={b.id} className="w-full rounded-lg border p-4 text-left hover:border-primary" onClick={() => open(b)}>
          <span className="line flex-wrap"><strong className="wrap-anywhere">{b.guest_name}</strong><span className={"chip " + b.status}>{b.status}</span></span>
          <span className="muted block">{b.package_name}</span>
          <span className="muted"><span className="whitespace-nowrap">{manila(b.check_in,"MMM d, h:mm a")}</span> – <span className="whitespace-nowrap">{manila(b.check_out, localDate(b.check_in) === localDate(b.check_out) ? "h:mm a" : "MMM d, h:mm a")}</span></span>
        </button>)}
      </div>
    </section>
  </div>;
}
