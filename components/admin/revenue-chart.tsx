import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { pesos } from "@/lib/display";

export default function RevenueChart({ revenue }: { revenue: { label: string; total: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={revenue} margin={{ left: 0, right: 0 }}>
        <CartesianGrid vertical={false} stroke="#d9ded8"/>
        <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#183d34" }} interval={0}/>
        <YAxis width={52} tick={{ fontSize: 11, fill: "#183d34" }} tickFormatter={v => "₱" + (v >= 1000 ? v / 1000 + "k" : v)}/>
        <Tooltip formatter={value => [pesos(Number(value) * 100), "Booked"]}/>
        <Bar dataKey="total" fill="var(--forest)" radius={[6,6,0,0]} maxBarSize={56} isAnimationActive={false}/>
      </BarChart>
    </ResponsiveContainer>
  );
}
