import { pendingAccess } from "@/repositories/operations";
import { OperationButton } from "@/components/admin/operation-button";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthDialog, type AuthMode } from "./dialog";
import { resort } from "@/config/resort.config";
import { currentSession } from "@/lib/session";
import { LoginForm } from "./form";
import { AuthSync } from "@/components/shared/auth-sync";

export type LoginProps = { searchParams: Promise<{ next?: string }> };
type Props = LoginProps & { mode: AuthMode };

async function Content({ searchParams, mode }: Props) {
  const { next } = await searchParams;
  if (next === "admin" && mode === "guest") redirect("/admin/login");
  const session = await currentSession();
  const staff = mode === "staff" || mode === "staffSignup";
  if (staff && session && session.role !== "guest") redirect("/admin");
  if (session && !staff) redirect("/account");
  if (session && mode === "staffSignup") return <div className="space-y-4">
    <AuthSync signedIn/>
    <h1 className="heading">Staff access</h1>
    {await pendingAccess(session.userId) ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">Request sent. Waiting for owner approval.</p> :
      <OperationButton kind="request" description="Send your account details to the owner for approval?"/>}
    <p className="muted">Share your account ID with the owner to verify your request. You can use guest bookings while you wait.</p>
    <div className="rounded-2xl bg-background p-4">
      <p className="text-sm font-semibold wrap-anywhere">{session.email}</p>
      <p className="mt-2 font-mono text-sm select-all wrap-anywhere">{session.userId}</p>
    </div>
    <Link className="cta w-full" href="/admin/login">Staff sign in</Link>
    <Link className="control w-full" href="/booking">My bookings</Link>
  </div>;
  return <>
    <AuthSync signedIn={!!session}/>
    <LoginForm mode={mode} next={next === "/" || next === "/account" || next === "/booking" ? next : undefined}/>
  </>;
}

export function AccessPage(props: Props) {
  return <main className="relative min-h-dvh bg-primary">
    <Image fill preload unoptimized className="object-cover" src={resort.cover.src} alt=""/>
    <AuthDialog>
      <Suspense fallback={<p role="status">Loading sign in...</p>}><Content {...props}/></Suspense>
    </AuthDialog>
  </main>;
}
