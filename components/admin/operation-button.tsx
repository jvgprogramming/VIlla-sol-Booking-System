"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Confirmation } from "@/components/shared/confirmation";
import { applyForStaff, decideAccess, removeBlock } from "@/actions/booking.actions";

const labels = {
  request: ["Request staff access", "Request sent"],
  approve: ["Approve staff", "Staff access granted"],
  decline: ["Decline", "Request declined"],
  revoke: ["Revoke access", "Staff access revoked"],
  reopen: ["Reopen dates", "Dates reopened"],
};

export function OperationButton({ kind, id, description }: {
  kind: keyof typeof labels; id?: string; description: string;
}) {
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [label, success] = labels[kind];
  const danger = kind === "revoke" || kind === "decline";
  function confirm() {
    setReview(false);
    setError("");
    start(async () => {
      try {
        const result = kind === "request" ? await applyForStaff()
          : kind === "reopen" ? await removeBlock(id!) : await decideAccess(id!, kind);
        if (!result.ok) setError(result.message);
        else if (kind !== "request") toast.success(success);
      } catch { setError("Refresh to check the result before retrying."); }
    });
  }
  return <div>
    <button className={danger ? "control text-(--danger)" : "control"} disabled={busy}
      onClick={() => setReview(true)}>{busy ? "Saving…" : label}</button>
    {error && <p role="alert" className="text-sm text-(--danger)">{error}</p>}
    {review && <Confirmation title={label + "?"} action={label} danger={danger} disabled={busy}
      onConfirm={confirm} onBack={() => setReview(false)}>
      <p className="wrap-anywhere">{description}</p>
      {kind === "approve" && <p>Confirm this person’s identity and account ID directly. Staff can manage reservations, guest passwords and payments.</p>}
    </Confirmation>}
  </div>;
}
