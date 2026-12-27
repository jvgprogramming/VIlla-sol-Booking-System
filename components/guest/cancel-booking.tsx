"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Confirmation } from "@/components/shared/confirmation";
import { cancelOwnBooking } from "@/actions/booking.actions";

export function CancelBooking({ id }: { id: string }) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const router = useRouter();
  function cancel() {
    setConfirm(false);
    setError("");
    start(async () => {
      try {
        const result = await cancelOwnBooking(id);
        if (!result.ok) return setError(result.message);
        toast.success("Booking cancelled");
        router.refresh();
      } catch { setError("Unable to confirm cancellation. Refresh and try again."); }
    });
  }
  return <div className="print:hidden">
    <button className="control text-red-800" disabled={busy} onClick={() => setConfirm(true)}>{busy ? "Cancelling..." : "Cancel booking"}</button>
    {error && <p role="alert">{error}</p>}
    {confirm && <Confirmation title="Cancel this booking?" action="Confirm cancellation" danger onBack={() => setConfirm(false)} onConfirm={cancel}>
      <p>This releases your stay and cannot be undone.</p>
    </Confirmation>}
  </div>;
}
