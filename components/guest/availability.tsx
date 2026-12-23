import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthTitle, moveMonth } from "@/lib/display";
import { startDemo } from "@/components/shared/start-demo";

type Day = { date: string; status: "available" | "past" | "booked" };

export function useAvailability(month: string, stay: string, enabled = true) {
  const url = "/api/availability?month=" + month + "&package=" + stay;
  const [result, setResult] = useState<{ url: string; days?: Day[]; error?: string }>();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    let fetching = false;
    async function refresh() {
      if (document.hidden || fetching) return;
      fetching = true;
      try {
        let response = await fetch(url, { signal, cache: "no-store" });
        if (response.status === 401) {
          const session = await startDemo();
          if (!session.ok) throw new Error();
          response = await fetch(url, { signal, cache: "no-store" });
        }
        if (!response.ok) throw new Error();
        const days: Day[] = await response.json();
        if (!signal.aborted) setResult(previous => {
          if (previous?.url === url && previous.days?.length === days.length &&
              previous.days.every((day, i) => day.status === days[i].status)) return previous;
          return { url, days };
        });
      } catch {
        if (!signal.aborted) setResult({ url, error: "Unable to check dates. Retrying in 5 seconds." });
      } finally {
        fetching = false;
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [url, enabled]);
  return enabled && result?.url === url ? result : undefined;
}

type Props = {
  month: string; min: string; selected: string; current?: string; days?: Day[]; error?: string;
  onMonth: (month: string) => void; onSelect: (date: string) => void;
};

export function Availability({ month, min, selected, current, days, error, onMonth, onSelect }: Props) {
  const first = new Date(month + "-01T00:00Z");
  const offset = first.getUTCDay();
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const height = Math.ceil((offset + count) / 7) * 46 - 2;
  return <div className="surface flex flex-col px-3 pt-3 pb-4 sm:px-6 sm:pt-4 sm:pb-6">
    <div className="line">
      <button type="button" className="control border-transparent px-0" aria-label="Previous month" disabled={month <= min} onClick={() => onMonth(moveMonth(month,-1))}><ChevronLeft size={19}/></button>
      <h3 className="font-semibold" aria-live="polite"><span className="value-update block" key={month}>{monthTitle(month)}</span></h3>
      <button type="button" className="control border-transparent px-0" aria-label="Next month" disabled={month >= "9999-12"} onClick={() => onMonth(moveMonth(month,1))}><ChevronRight size={19}/></button>
    </div>
    <div className="grid grid-cols-7 gap-0.5 text-center text-xs font-medium text-muted-foreground">
      {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(day => <span key={day} className="py-2">{day}</span>)}
    </div>
    <div className="grid grow" style={{ minHeight: height }}>
      {!days ? <div role="status" className="relative grid auto-rows-fr grid-cols-7 gap-0.5">
        {Array.from({length: count}, (_, i) => <div key={i} style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
          className="rounded-md bg-background motion-safe:animate-pulse"/>)}
        <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-white py-3 text-center text-sm">{error ?? "Checking availability…"}</span>
      </div> :
        <div className="grid auto-rows-fr grid-cols-7 gap-0.5 text-center text-sm tabular-nums">
          {days.map(({ date, status }, i) => {
            const original = current === date;
            const active = !original && selected === date && status === "available";
            const style = original ? "bg-background ring-1 ring-inset ring-primary text-primary" : active ? "bg-primary text-white" :
              status === "available" ? "bg-accent hover:bg-[#beefeb] hover:ring-1 hover:ring-inset hover:ring-primary" :
              status === "booked" ? "bg-[#fae9d9] text-[#83421e] line-through" : "text-stone-500";
            return <button key={date} type="button" disabled={original || status !== "available"}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              aria-pressed={active} aria-label={date + " " + (original ? "current arrival" : status)} onClick={() => onSelect(date)}
              className={"date-choice min-h-11 rounded-2xl font-medium focus-visible:z-10 " + style}>{Number(date.slice(-2))}</button>;
          })}
        </div>}
    </div>
    <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs font-medium">
      {current?.startsWith(month) && <span><i className="mr-1 inline-block size-3 rounded-sm bg-background ring-1 ring-primary"/> Current</span>}
      <span><i className="mr-1 inline-block size-3 rounded-sm bg-accent ring-1 ring-[#9bb3a4]"/> Available</span>
      <span><i className="mr-1 inline-block size-3 rounded-sm bg-[#fae9d9] ring-1 ring-[#c39e82]"/> Booked</span>
      <span className="text-muted-foreground"><i className="mr-1 inline-block size-3 rounded-sm border border-stone-400"/> Past</span>
    </div>
    {selected === current && selected ? <p role="alert" className="mt-4 text-red-800">Choose a different arrival date.</p> : selected && days && !days.some(day => day.date === selected && day.status === "available") &&
      <p role="alert" className="mt-4 text-red-800">This slot is no longer available. Choose another date.</p>}
  </div>;
}
