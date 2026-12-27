"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { addBlock } from "@/actions/booking.actions";
import { Confirmation } from "@/components/shared/confirmation";

export function BlockForm({ today }: { today: string }) {
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [busy, run] = useTransition();
  function save() {
    setConfirm(false);
    run(async () => {
      try {
        const result = await addBlock({ start, end, reason });
        if (!result.ok) return setError(result.message);
        setReason("");
        toast.success("Dates blocked", { description: start + " through " + end });
      } catch { setError("Refresh the calendar to check whether these dates were blocked."); }
    });
  }
  return <form className="panel" onSubmit={event => { event.preventDefault(); setError(""); setConfirm(true); }}>
    <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2" disabled={busy}>
      <legend className="heading mb-2">Block dates</legend>
      <p className="muted sm:col-span-2">Both dates are included. Any stay touching a blocked day will be unavailable, including overnight packages.</p>
      <label>First day<input className="field mt-1" required type="date" min={today} value={start}
        onChange={e => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }}/></label>
      <label>Last day<input className="field mt-1" required type="date" min={start} value={end} onChange={e => setEnd(e.target.value)}/></label>
      <label className="sm:col-span-2">Reason · staff only<input required className="field mt-1" maxLength={160} value={reason} placeholder="Pool cleaning" onChange={e => setReason(e.target.value)}/></label>
      {error && <p role="alert" className="text-(--danger) sm:col-span-2">{error}</p>}
      <button className="cta justify-self-start" disabled={!reason.trim()}>{busy ? "Saving…" : "Review block"}</button>
    </fieldset>
    {confirm && <Confirmation title="Close the villa?" action="Block dates" onBack={() => setConfirm(false)} onConfirm={save}>
      <p className="wrap-anywhere">{reason} · {start} through {end} (Manila)</p>
      <p>Confirmed stays prevent closure. Pending requests will stay on file and cannot be approved while blocked.</p>
    </Confirmation>}
  </form>;
}
