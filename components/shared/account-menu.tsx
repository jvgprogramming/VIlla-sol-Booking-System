import Link from "next/link";
import { currentSession } from "@/lib/session";
import { signOut } from "@/actions/account.actions";
import { AuthSync } from "./auth-sync";

export async function AccountMenu() {
  const session = await currentSession();
  if (!session) return <><AuthSync signedIn={false}/><Link className="control" href="/login">Sign in</Link></>;
  return <div className="flex flex-wrap gap-2">
    <AuthSync signedIn/>
    {session.role !== "guest" && <Link className="control" href="/admin">Admin</Link>}
    <form action={signOut}><button className="control">Sign out</button></form>
  </div>;
}
