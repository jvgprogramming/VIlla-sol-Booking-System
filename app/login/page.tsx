import { Suspense } from "react";
import { redirect } from "next/navigation";
import { demoMode } from "@/lib/booking-scope";
import { Brand } from "@/components/shared/brand";
import { currentSession } from "@/lib/session";
import { LoginForm, StaffLogin } from "./form";
import { AuthSync } from "@/components/shared/auth-sync";

type Props = { searchParams: Promise<{next?: string; link?: string}> };
async function Login(props: Props) {
  if (demoMode()) redirect("/");
  const { next, link } = await props.searchParams;
  const session = await currentSession();
  if (next === "admin") {
    if (session && session.role !== "guest") redirect("/admin");
    return <StaffLogin/>;
  }
  if (session) redirect("/booking");
  return <>
    <AuthSync signedIn={false}/>
    <LoginForm link={link}/>
  </>;
}
export default function Page(props: Props) {
  return <main className="mx-auto max-w-md space-y-6 px-4 py-12">
    <Brand/>
    <section className="panel"><Suspense fallback={<p role="status">Loading sign in…</p>}><Login {...props}/></Suspense></section>
  </main>;
}
