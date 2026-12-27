import { Suspense } from "react";
import "./theme.css";
import "./dashboard.css";
import { ThemeBootstrap } from "@/components/admin/theme-picker";
import { currentSession } from "@/lib/session";
import { pendingStaffCount } from "@/repositories/operations";
import { OwnerLink, Sidebar } from "@/components/admin/sidebar";

async function StaffLink() {
  if ((await currentSession())?.role !== "owner") return null;
  const count = await pendingStaffCount();
  return <OwnerLink count={count}/>;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-shell" suppressHydrationWarning>
    <ThemeBootstrap/>
    <Sidebar><Suspense fallback={null}><StaffLink/></Suspense></Sidebar>
    <main className="admin-main">{children}</main>
  </div>;
}
