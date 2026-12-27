"use client";

import type { AuthMode } from "./dialog";
import { Confirmation } from "@/components/shared/confirmation";
import { startTransition, useActionState, useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { changePassword, resetGuestPassword, signIn, staffSignIn } from "@/actions/account.actions";

function PasswordField({ label = "Password", current = false, name = "password" }: { label?: string; current?: boolean; name?: string }) {
  const [shown, show] = useState(false);
  return <div className="relative">
    <label className="block">{label}
      <span className="relative mt-2 block">
        <input className="field pr-12" name={name}
          aria-label={label} type={shown ? "text" : "password"} autoComplete={current ? "current-password" : "new-password"}
          minLength={8} maxLength={128} required/>
      </span>
    </label>
    <div className="absolute bottom-1 right-1">
      <button type="button" className="grid size-11 place-items-center text-primary"
        aria-label={(shown ? "Hide " : "Show ") + label.toLowerCase()} onClick={() => show(!shown)}>
        {shown ? <EyeOff size={18}/> : <Eye size={18}/>}
      </button>
    </div>
  </div>;
}

export function LoginForm({ next, mode = "guest", switchMode }: {
  next?: string; mode?: AuthMode; switchMode?: (mode: AuthMode) => void;
}) {
  const switchTo = (target: AuthMode) => switchMode ? (event: { preventDefault(): void }) => {
    event.preventDefault();
    switchMode(target);
  } : undefined;
  const [signup, setSignup] = useState(mode === "signup" || mode === "staffSignup");
  const staff = mode === "staff" || mode === "staffSignup";
  const inline = next === "inline";
  const [error, action, pending] = useActionState(staff && !signup ? staffSignIn : signIn, "");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const switchText = signup ? "Already have an account? Sign in" : "Create an account";
  const path = signup ? "/login" : "/signup";
  return <form action={action} className="space-y-4" aria-busy={pending} onSubmit={() => setEditing(false)} onInput={() => setEditing(true)}>
    <h1 className="heading">{staff ? (signup ? "Staff sign up" : "Staff sign in") : signup ? "Create your account" : "Guest sign in"}</h1>
    <input type="hidden" name="next" value={next ?? ""}/>
    <input type="hidden" name="intent" value={mode === "staffSignup" ? "staffSignup" : signup ? "signup" : "login"}/>
    {signup && <>
      <p className="muted">{staff ? "Create your account, then request approval from the Villa Sol operator to access the dashboard." : "Create an account to book your stay and manage reservations."}</p>
      <label className="block">Full name<input className="field mt-2" name="name" value={name} onChange={event => setName(event.target.value)} autoComplete="name" required minLength={2} maxLength={100}/></label>
    </>}
    <label className="block">{staff ? "Work email" : "Email address"}<input className="field mt-2" name="email" value={email} onChange={event => setEmail(event.target.value)} type="email" autoComplete="username" required maxLength={254}/></label>
    <PasswordField key={signup ? "signup" : "signin"} current={!signup}/>
    {signup ? <p className="muted">Use at least 8 characters.</p> : !staff && <p className="muted">Forgot your password? Contact Villa Sol to reset it.</p>}
    {error && !editing && !pending && <p role="alert" className="text-sm text-red-800">{error}</p>}
    <button className="cta w-full" type="submit" disabled={pending}>{pending ? "Please wait..." : signup ? "Sign up" : staff ? "Sign in to dashboard" : "Sign in"}</button>
    {staff ? <>
      <Link className="control w-full" onNavigate={switchTo(signup ? "staff" : "staffSignup")} href={signup ? "/admin/login" : "/admin/signup"}>{signup ? "Staff sign in" : "Staff sign up"}</Link>
      <Link className="block text-center text-sm font-semibold text-primary" onNavigate={switchTo("guest")} href="/login">Guest sign in</Link>
    </> :
      inline && !switchMode ? <button type="button" disabled={pending} className="control w-full" onClick={() => { setSignup(!signup); setEditing(true); }}>{switchText}</button> :
      <Link className="control w-full" onNavigate={switchTo(signup ? "guest" : "signup")} href={path + (!inline && next ? "?next=" + encodeURIComponent(next) : "")}>{switchText}</Link>}
    {!staff && !signup && (!inline || switchMode) && <Link onNavigate={switchTo("staff")} className="block pt-2 text-center text-sm font-semibold text-primary" href="/admin/login">Staff sign in</Link>}
  </form>;
}

export function PasswordForm({ guestId }: { guestId?: string }) {
  const [message, submit, busy] = useActionState(guestId ? resetGuestPassword : changePassword, "");
  const form = useRef<HTMLFormElement>(null);
  const [confirming, setConfirming] = useState(false);
  return <form ref={form} className="mt-4 max-w-md space-y-4" action={submit}
    onSubmit={event => {
      if (guestId) return;
      event.preventDefault();
      setConfirming(true);
    }}>
    {confirming && <Confirmation title="Change password and sign out?" action="Change and sign out"
      disabled={busy} onBack={() => setConfirming(false)}
      onConfirm={() => {
        setConfirming(false);
        const data = new FormData(form.current!);
        startTransition(() => submit(data));
      }}>
      <p>After saving, sign in again with your new password.</p>
    </Confirmation>}
    {guestId ? <>
      <input type="hidden" name="guestId" value={guestId}/>
      <p className="muted">Confirm the guest&rsquo;s identity before sharing a temporary password privately.</p>
    </> : <PasswordField current label="Current password" name="current"/>}
    <PasswordField label={guestId ? "Temporary password" : "New password"}/>
    <p className="muted">Use at least 8 characters.{!guestId && " You will need to sign in again."}</p>
    {message && <p role="status" className="text-sm">{message}</p>}
    <button type="submit" className="cta" disabled={busy}>{busy ? "Saving..." : guestId ? "Set temporary password" : "Change password"}</button>
  </form>;
}
