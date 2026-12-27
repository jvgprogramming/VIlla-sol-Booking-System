import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { pesos } from "@/lib/display";

export default function RevenueChart({ revenue }: { revenue: { label: string; total: number }[] }) {
  const empty = !revenue.some(row => row.total > 0);
  return <ResponsiveContainer width="100%" height="100%">
    <AreaChart data={revenue} margin={{ left: 0, right: 16, top: 10, bottom: 0 }}>
      <defs>
        <linearGradient id="villa-revenue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--plot-mid)" stopOpacity={0.36}/>
          <stop offset="100%" stopColor="var(--plot-mid)" stopOpacity={0.025}/>
        </linearGradient>
      </defs>
      <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4"/>
      <XAxis dataKey="label" tick={{fontSize:11,fill:"var(--quiet)"}} tickLine={false} axisLine={false} tickMargin={9} interval={0}/>
      <YAxis domain={empty ? [0,1] : [0,"auto"]} width={empty ? 30 : 49} tickCount={4} tickLine={false} axisLine={false} tick={{fontSize:11,fill:"var(--quiet)"}}
        tickFormatter={v => empty && v !== 0 ? "" : "₱" + Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1}).format(v)}/>
      <Tooltip formatter={value => [pesos(Number(value)*100),"Booked"]} cursor={{stroke:"var(--control-line)",strokeDasharray:"3 3"}}
        itemStyle={{color:"var(--pine)"}} labelStyle={{color:"var(--ink)"}}
        contentStyle={{backgroundColor:"var(--overlay)",borderRadius:14,border:"1px solid var(--line)",fontSize:13}}/>
      <Area type="monotone" dataKey="total" stroke="var(--plot)" strokeWidth={2.5} fill="url(#villa-revenue)"
        dot={{r:3,strokeWidth:2,fill:"var(--surface)"}} activeDot={{r:5,stroke:"var(--surface)",fill:"var(--plot)"}} isAnimationActive={false}/>
    </AreaChart>
  </ResponsiveContainer>;
}
