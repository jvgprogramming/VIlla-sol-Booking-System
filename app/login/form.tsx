"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { signIn, staffSignIn } from "@/actions/account.actions";

export function StaffLogin() {
  const [error, action, pending] = useActionState(staffSignIn, "");
  return <form action={action} className="space-y-5" aria-busy={pending}>
    <h1 className="heading">Staff sign in</h1>
    <p className="muted">Use your staff or owner account to open the dashboard.</p>
    <label className="block">Work email<input className="field mt-2" name="email" type="email" autoComplete="username" required maxLength={254}/></label>
    <label className="block">Password<input className="field mt-2" name="password" type="password" autoComplete="current-password" required maxLength={1024}/></label>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    <button type="submit" className="cta w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in to dashboard"}</button>
    <Link className="control w-full" href="/booking">Guest bookings</Link>
  </form>;
}

type Method = "send" | "password" | "verify";

export function LoginForm({ next, link }: { next?: string; link?: string }) {
  const [method, setMethod] = useState<Method>("send");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState(link);
  // Reset only the previous method's status and secret fields. Keep the entered address.
  return <GuestForm key={method} next={next} method={method} email={email} setEmail={setEmail}
    notice={notice} switchTo={value => { setNotice(undefined); setMethod(value); }}/>;
}

function GuestForm({ next, method, email, setEmail, notice, switchTo }: {
  next?: string; method: Method; email: string; setEmail: (email: string) => void;
  notice?: string; switchTo: (method: Method) => void;
}) {
  const [state, action, pending] = useActionState(signIn, { email: "", error: "" });
  const sent = method === "send" && !!state.email;
  const [editing, setEditing] = useState(false);
  const showError = !editing && !pending && state.error;
  return <form action={action} className="space-y-4" aria-busy={pending} onSubmit={() => setEditing(false)}>
    <h1 className="heading">{sent ? "Check your email" : method === "verify" ? "Enter your code" : "Guest sign in"}</h1>
    <input type="hidden" name="next" value={next ?? ""}/>
    <input type="hidden" name="intent" value={method}/>
    {notice && !sent && !pending && !editing && !state.error && <p role="alert" className="text-sm text-red-800">{notice === "browser"
      ? "Open the newest link in the same browser and on the same device where you requested it."
      : "This link could not be used. It may have expired or already been opened."}</p>}
    {sent ? <>
      <p className="muted wrap-anywhere" role="status">Open the newest sign-in link sent to <strong>{state.email}</strong> in this browser.</p>
      <input name="email" type="hidden" value={state.email}/>
    </> : <>
      {method === "send" && <p className="muted">We’ll email you a link to open your bookings.</p>}
      <label className="block">Email address<input className="field mt-2" name="email" type="email" required
        autoComplete="username" maxLength={254} value={email} readOnly={pending}
        onChange={e => { setEditing(true); setEmail(e.target.value); }}/></label>
    </>}
    {method === "verify" && <label className="block">Email code<input className="field mt-2 tracking-widest" type="text" name="code"
      inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6,10}" maxLength={10}/></label>}
    {method === "password" && <label className="block">Password<input className="field mt-2" type="password" name="password"
      autoComplete="current-password" required maxLength={1024}/></label>}
    {showError && <p className="text-sm text-red-800" role="alert">{state.error}</p>}
    <button className="cta w-full" disabled={pending} type="submit">
      {pending ? "Please wait…" : method !== "send" ? "Sign in" : sent ? "Resend sign-in link" : "Send sign-in link"}
    </button>
    <div className="flex flex-wrap justify-between gap-x-3 text-sm font-medium text-primary">
      {method !== "send" && <button type="button" className="min-h-11" disabled={pending} onClick={() => switchTo("send")}>Use a sign-in link</button>}
      {method !== "password" && <button type="button" className="min-h-11" disabled={pending} onClick={() => switchTo("password")}>Use a password</button>}
      {method !== "verify" && <button type="button" className="min-h-11" disabled={pending} onClick={() => switchTo("verify")}>I already have a code</button>}
    </div>
    {sent && <div className="line text-sm text-primary"><a href="/login">Change email</a><a href="/booking">Open my bookings</a></div>}
    {next !== "inline" && <Link className="block border-t pt-4 text-center text-sm font-semibold text-primary" href="/login?next=admin">Staff sign in</Link>}
  </form>;
}
