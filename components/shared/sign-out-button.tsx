"use client";

import { useState, useTransition } from "react";
import { LogOut } from "lucide-react";
import { signOut } from "@/actions/account.actions";
import { Confirmation } from "./confirmation";

export function SignOutButton({ disabled, compact }: { disabled?: boolean; compact?: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const label = "Sign out";

  return <>
    <button type="button" className={compact ? "rail-item" : "control"} aria-label={pending ? "Signing out..." : label} data-tip={compact ? label : undefined} disabled={disabled || pending} onClick={() => setConfirming(true)}>
      {compact && <LogOut/>}<span className={compact ? "rail-label" : undefined}>{pending ? "Signing out..." : label}</span>
    </button>
    {confirming && <Confirmation title={label + "?"} action={label} disabled={disabled || pending}
      onBack={() => setConfirming(false)}
      onConfirm={() => {
        setConfirming(false);
        startTransition(signOut);
      }}>
      <p>You will need to sign in again to access your account.</p>
    </Confirmation>}
  </>;
}
