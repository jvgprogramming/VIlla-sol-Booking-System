import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentSession } from "@/lib/session";
import { localDate } from "@/lib/dates";
import { DeskForm } from "@/components/admin/desk-form";

async function Desk() {
  const session = await currentSession();
  if (!session || session.role === "guest") redirect("/admin/login");
  return <DeskForm today={localDate(new Date())}/>;
}

export default function Page() {
  return <Suspense fallback={<p role="status">Loading booking form…</p>}><Desk/></Suspense>;
}
