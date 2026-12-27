import { Suspense } from "react";
import { redirect } from "next/navigation";
import { currentSession } from "@/lib/session";
import { teamList } from "@/repositories/operations";
import { OperationButton } from "@/components/admin/operation-button";

async function Team() {
  const session = await currentSession();
  if (!session || session.role === "guest") redirect("/admin/login");
  if (session.role !== "owner") redirect("/admin");
  const rows = await teamList();
  return <div className="portal-stack py-6">
    <h1 className="page-title">Staff access</h1>
    <p className="muted">Verify each person and their account ID directly before approving. Only owners can change staff access.</p>
    {["Requests", "Team members"].map((title,i) => {
      const group = rows.filter(row => (row.role === "pending") === (i === 0));
      return <section key={title} className="panel space-y-4">
        <h2 className="heading">{title} ({group.length})</h2>
        {!group.length && <p className="muted">No pending requests.</p>}
        {group.map(row => <div className="line flex-wrap gap-3 border-t pt-4" key={row.id}>
          <div className="min-w-0 wrap-anywhere">
            <strong>{row.name || row.email}</strong> · <span className="capitalize">{row.role}</span>
            {row.name && <p>{row.email}</p>}
            <p className="muted select-all font-mono text-xs">{row.id}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {row.role === "pending" && <>
              <OperationButton kind="approve" id={row.id} description={row.email + " · " + row.id}/>
              <OperationButton kind="decline" id={row.id} description={row.email}/>
            </>}
            {row.role === "staff" && <OperationButton kind="revoke" id={row.id}
              description={row.email + " will lose dashboard access and keep their guest account."}/>}
          </div>
        </div>)}
      </section>;
    })}
  </div>;
}

export default function TeamPage() {
  return <Suspense fallback={<p role="status">Loading staff…</p>}><Team/></Suspense>;
}
