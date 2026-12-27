import { Suspense } from "react";
import Link from "next/link";
import { UserCheck } from "lucide-react";
import { currentSession } from "@/lib/session";
import { pendingStaffCount } from "@/repositories/operations";
import { Sidebar } from "@/components/admin/sidebar";

async function StaffLink() {
  if ((await currentSession())?.role !== "owner") return null;
  const count = await pendingStaffCount();
  return <Link href="/admin/team" className="flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-[13px] font-medium text-primary hover:bg-accent max-lg:grow sm:px-3 sm:text-sm lg:justify-start lg:gap-3">
    <UserCheck size={17} className="max-[370px]:hidden"/>Staff access
    {count > 0 && <span className="rounded-full bg-primary px-2 text-xs text-white" aria-label={count + " pending requests"}>{count}</span>}
  </Link>;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-shell min-h-screen lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)]">
    <Sidebar><Suspense fallback={null}><StaffLink/></Suspense></Sidebar>
    <main className="mx-auto w-full min-w-0 max-w-[1500px] px-4 pb-10 sm:px-6 xl:px-8">{children}</main>
  </div>;
}
