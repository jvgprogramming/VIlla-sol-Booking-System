import { TransactionTotals } from "./transaction-totals";
import type { Booking } from "@/repositories/booking-view.repository";
import { activityState } from "@/lib/booking-activity";
import { manila, pesos } from "@/lib/display";

export function Summary({ booking: b }: { booking: Booking }) {
  const { payments, paid } = activityState(b);
  return <div className="space-y-3 text-sm tabular-nums">
    <p className="text-base font-semibold">{b.package_name} · {b.guest_count} {b.guest_count === 1 ? "guest" : "guests"}</p>
    <div className="grid grid-cols-2 gap-2 rounded-lg bg-accent p-4">
      {([["Arrival",b.check_in],["Departure",b.check_out]] as const).map(([label,when]) =>
        <div key={label}><p className="mb-1 text-xs font-medium text-muted-foreground">{label} · Manila</p>
          <strong>{manila(when,"MMM d, yyyy")}</strong><br/>{manila(when,"h:mm a")}
        </div>)}
    </div>
    <div className="line pt-2"><span>Base rate</span>{pesos(b.base_rate_centavos)}</div>
    {b.extras.map(e => <div key={e.name} className="line"><span>{e.name} × {e.quantity}</span>{pesos(e.total)}</div>)}
    <TransactionTotals total={b.total_amount_centavos} deposit={b.downpayment_centavos} paid={paid} cancelled={b.status === "cancelled"}/>
    {payments.map(p => <div key={p.id} className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-teal-950 shadow-sm">
      <p className="line font-medium"><span>{p.kind === "deposit" ? "Deposit" : "Balance"} receipt #{p.id}</span>{pesos(p.amount_centavos!)}</p>
      <p className="muted">{manila(new Date(p.created_at))} · Manila</p>
    </div>)}
    <p className="muted">{b.payment_method === "cash" ? "Cash" : b.payment_method === "gcash" ? "GCash" : "Bank transfer"}</p>
  </div>;
}
