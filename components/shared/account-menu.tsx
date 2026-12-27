import Link from "next/link";
import { AuthLink } from "@/app/login/dialog";
import { currentSession } from "@/lib/session";
import { SignOutButton } from "@/components/shared/sign-out-button";
import { AuthSync } from "./auth-sync";

export async function AccountMenu() {
  const session = await currentSession();
  if (!session) return <><AuthSync signedIn={false}/><div className="flex items-center gap-3 text-sm font-semibold"><AuthLink className="py-3" mode="signup">Sign up</AuthLink><AuthLink className="control" mode="guest">Sign in</AuthLink></div></>;
  return <div className="flex flex-wrap justify-end gap-2">
    <AuthSync signedIn/>
    {session.role === "guest" && <Link href="/account" prefetch={false} className="hidden max-w-32 items-center gap-2 text-sm font-semibold lg:flex" aria-label="My account">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-primary">{(session.name || session.email || "G").slice(0, 1).toUpperCase()}</span>
      <span className="truncate">{session.name?.split(" ")[0] || "Account"}</span>
    </Link>}
    {session.role !== "guest" && <Link className="control" href="/admin">Admin</Link>}
    <SignOutButton/>
  </div>;
}
