import { resort } from "@/config/resort.config";

export function Brand() {
  return <span className="inline-flex items-center gap-2.5">
    <svg className="size-9 max-[370px]:size-8 sm:size-11" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" aria-hidden="true">
      <path d="M13 29a11 11 0 0 1 22 0" fill="var(--sand)" stroke="none"/>
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={i % 2 ? "M24 14V10" : "M24 14V6"} transform={`rotate(${i * 15 - 90} 24 29)`} />)}
      <path d="M3 33q5-3 10 0t11 0 11 0 10 0M7 38q4-2 8 0t9 0 9 0 8 0M15 43q4 2 9 0t9 0"/>
    </svg>
    <span className="text-2xl leading-none font-semibold tracking-[-.04em] max-[370px]:text-xl sm:text-[1.75rem]">{resort.name}</span>
  </span>;
}
