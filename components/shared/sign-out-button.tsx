"use client";

import { useState, useTransition } from "react";
import { signOut } from "@/actions/account.actions";
import { Confirmation } from "./confirmation";

export function SignOutButton({ disabled }: { disabled?: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const label = "Sign out";

  return <>
    <button type="button" className="control" disabled={disabled || pending} onClick={() => setConfirming(true)}>
      {pending ? "Signing out..." : label}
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
