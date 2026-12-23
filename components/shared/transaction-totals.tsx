import { pesos } from "@/lib/display";

type Props = { total: number; deposit: number; paid?: number; cancelled?: boolean };

export function TransactionTotals({ total, deposit, paid, cancelled }: Props) {
  const quote = paid === undefined;
  return <div className="transaction-totals tabular-nums" aria-live="polite" aria-atomic="true">
    <div className="line flex-wrap font-semibold">
      <span>Total</span><span className="value-update text-2xl tracking-tight" key={total}>{pesos(total)}</span>
    </div>
    <div className="line flex-wrap">
      <span>{quote ? "50% deposit" : "Required deposit (50%)"}</span>
      <strong className="deposit-amount">{pesos(deposit)}</strong>
    </div>
    {!quote && <div className="line flex-wrap"><span>Verified payments</span>
      <strong>{paid ? pesos(paid) : "Awaiting review"}</strong></div>}
    {!cancelled && (quote || paid > 0) && <div className="line flex-wrap">
      <span>{quote ? "Balance after deposit" : "Remaining balance"}</span>
      <strong>{paid === total ? "Paid in full" : pesos(total - (paid ?? deposit))}</strong>
    </div>}
  </div>;
}
