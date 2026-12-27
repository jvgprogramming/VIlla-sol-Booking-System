import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentSession } from "@/lib/session";
import { closures } from "@/repositories/operations";
import { localDate, shiftDate } from "@/lib/dates";
import { BlockForm } from "@/components/admin/block-form";
import { OperationButton } from "@/components/admin/operation-button";

async function Maintenance() {
  const session = await currentSession();
  if (!session || session.role === "guest") redirect("/admin/login");
  const rows = await closures();
  return <div className="portal-stack py-6">
    <h1 className="page-title">Maintenance</h1>
    <BlockForm today={localDate(new Date())}/>
    <section className="panel space-y-4">
      <h2 className="heading">Active and upcoming blocks</h2>
      {!rows.length && <p className="muted">No scheduled closures.</p>}
      {rows.map(row => {
        const range = row.start + " through " + shiftDate(row.end,-1);
        return <div key={row.id} className="line flex-wrap gap-3 border-t pt-4">
          <div className="min-w-0 wrap-anywhere"><strong>{row.reason}</strong><p className="muted">{range}</p></div>
          <OperationButton kind="reopen" id={row.id} description={range + " will be available for reservations again."}/>
        </div>;
      })}
    </section>
  </div>;
}
export default function Page() {
  return <Suspense fallback={<p role="status">Loading maintenance…</p>}><Maintenance/></Suspense>;
}
