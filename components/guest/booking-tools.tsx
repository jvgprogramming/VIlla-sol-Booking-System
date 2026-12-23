"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function BookingTools({ printable }: { printable: boolean }) {
  const router = useRouter();
  useEffect(() => {
    function refresh() { if (!document.hidden) router.refresh(); }
    const timer = setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return <div className="flex flex-wrap gap-2 print:hidden">
    {printable && <button className="cta" onClick={() => window.print()}>Print / Save PDF</button>}
    <button className="control" onClick={() => router.refresh()}>Refresh status</button>
  </div>;
}
