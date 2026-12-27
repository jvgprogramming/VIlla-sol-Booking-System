import { memo, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ChevronUp, UsersRound } from "lucide-react";
import { localDate, shiftDate } from "@/lib/dates";
import { manila } from "@/lib/display";
import type { Booking } from "@/repositories/booking-view.repository";
import { pageSize } from "./booking-query";

export type ScheduleDates = { today: string; month: string; days: number };
type Props = ScheduleDates & {
  rows: Booking[];
  open: (booking: Booking) => void;
  busy: boolean;
  children: ReactNode;
};

const periods = ["Daily", "Weekly", "Monthly"] as const;
const displayDate = (date: string, format = "MMM d") => manila(new Date(date + "T00:00Z"), format);

export function StaySchedule({ rows, month, days, today, open, busy, children }: Props) {
  const [period, setPeriod] = useState<typeof periods[number]>("Weekly");
  const first = month + "-01";
  const last = shiftDate(first, days - 1);
  const [cursor, setCursor] = useState(today.startsWith(month) ? today : first);
  const start = period === "Monthly" ? first : cursor;
  const length = period === "Monthly" ? days : period === "Weekly" ? 7 : 1;
  const end = shiftDate(start, length - 1);

  function move(direction: number) {
    const next = shiftDate(start, direction * length);
    setCursor(next < first ? first : next > last ? last : next);
  }

  return <section aria-label="Stay schedule" className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      <div role="group" aria-label="Schedule period" className="flex rounded-lg bg-background p-1 max-sm:w-full">
        {periods.map(label => <button key={label} type="button" aria-pressed={label === period}
          onClick={() => setPeriod(label)}
          className="min-h-9 grow rounded-md px-4 text-sm font-medium text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-primary sm:px-5">
          {label}
        </button>)}
      </div>
      {period !== "Monthly" && <div className="flex items-center gap-1 text-sm">
        <button type="button" className="control border-0 px-1" disabled={start <= first} aria-label="Earlier dates" onClick={() => move(-1)}><ChevronLeft size={16}/></button>
        <span aria-live="polite" className="font-medium">{displayDate(start)}{length > 1 && " – " + displayDate(end)}</span>
        <button type="button" className="control border-0 px-1" disabled={end >= last} aria-label="Later dates" onClick={() => move(1)}><ChevronRight size={16}/></button>
      </div>}
      {children}
    </div>
    <ScheduleGrid key={start + period} rows={rows} start={start} length={length} today={today} open={open} busy={busy}/>
  </section>;
}

type GridProps = Pick<Props, "rows" | "today" | "open" | "busy"> & { start: string; length: number };

// Keep date conversion and layout independent of uncommitted search keystrokes.
const ScheduleGrid = memo(function ScheduleGrid({ rows, start, length, today, open, busy }: GridProps) {
  const dates = useMemo(() => Array.from({ length }, (_, i) => shiftDate(start, i)), [length, start]);
  const end = dates[length - 1];

  // Bookings can cross midnight or the selected month. Paint each occupied Manila date.
  const stays = useMemo(() => rows.map(booking => ({
    booking,
    arrival: localDate(booking.check_in),
    departure: localDate(new Date(+booking.check_out - 1)),
  })).filter(stay => stay.arrival <= end && stay.departure >= start)
    .sort((a, b) => +a.booking.check_in - +b.booking.check_in), [rows, start, end]);
  const groups = Map.groupBy(stays.slice(0, pageSize), stay => stay.booking.package_name);

  return <>
    <div className="schedule-scroll" tabIndex={0} role="region" aria-label="Bookings by package and date">
      <div className="schedule-grid" style={{ "--date-count": length } as React.CSSProperties}>
        <div className="schedule-label flex items-center px-4 text-sm font-medium max-md:col-span-full max-md:min-h-12">Stays ({stays.length})</div>
        {dates.map(date => <div key={date} className={"hidden border-l py-3 text-center md:block " + (date === today ? "bg-accent text-primary" : "")}>
          <time dateTime={date} aria-label={displayDate(date, "EEEE, MMMM d, yyyy")} className="block text-sm font-semibold">{date.slice(-2)}</time>
          <span className="text-xs uppercase text-muted-foreground">{displayDate(date, "EEE")}</span>
        </div>)}
        {Array.from(groups, ([name, entries]) => <details key={name} open className="col-span-full grid grid-cols-subgrid">
          <summary className="col-span-full cursor-pointer list-none border-t bg-background">
            <span className="schedule-label flex min-h-10 items-center justify-between gap-1 bg-background px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {name} <ChevronUp size={15}/>
            </span>
          </summary>
          {entries.map(({ booking: b, arrival, departure }) => {
            const from = arrival < start ? 0 : dates.indexOf(arrival);
            const to = departure > end ? length - 1 : dates.indexOf(departure);
            return <div key={b.id} className="col-span-full grid min-h-18 grid-cols-subgrid border-t">
              <div className="schedule-label flex flex-col justify-center gap-1 px-4">
                <span className="text-sm font-medium">{manila(b.check_in, "MMM d")}</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground"><UsersRound size={13}/>{b.guest_count} guests</span>
              </div>
              <div className="schedule-lines col-start-2 -col-end-1 row-start-1" style={{ backgroundSize: (100 / length) + "% 100%" }}/>
              <button type="button" disabled={busy} onClick={() => open(b)}
                aria-label={b.guest_name + ", " + name + ", " + b.status + ", " + manila(b.check_in) + " to " + manila(b.check_out)}
                className={"stay-block " + b.status} style={{ "--stay-column": (from + 2) + " / " + (to + 3) } as React.CSSProperties}>
                <span className="line-clamp-2 text-[13px] leading-tight font-semibold wrap-anywhere">{b.guest_name}</span>
                <span className="mt-0.5 block text-[11px] capitalize">{b.status} · {manila(b.check_in, "HH:mm")}</span>
              </button>
            </div>;
          })}
        </details>)}
      </div>
      {!stays.length && <div className="sticky left-0 border-t px-4 py-8 text-center text-sm text-muted-foreground">
        No matching stays in this period. <a className="font-medium text-primary underline" href="#all-bookings">View all dates</a>
      </div>}
    </div>
    {stays.length > pageSize && <a href="#all-bookings" className="text-sm text-primary underline">Showing the first {pageSize} stays. View all bookings</a>}
  </>;
});
