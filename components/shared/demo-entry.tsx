"use client";

import { useRouter, usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowUpRight, LoaderCircle } from "lucide-react";
import { startDemo } from "./start-demo";

export function DemoEntry() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  async function enter() {
    setError("");
    try {
      const response = await startDemo();
      if (response.ok) {
        if (pathname.startsWith("/admin")) router.refresh();
        else router.push("/admin");
        return;
      }
      setError(response.status === 429 ? "Demo is busy. Try again in a minute." : "Demo unavailable. Please retry.");
    } catch {
      setError("Check your connection and try again.");
    }
  }

  return (
    <div>
      <button onClick={() => startTransition(enter)} disabled={pending} className="control min-w-30 rounded-full border-transparent bg-white text-[13px] whitespace-nowrap max-[370px]:px-2 sm:px-5 sm:text-sm [&_svg]:size-4">
        {pending ? <><span>Opening<span className="max-[370px]:sr-only"> demo</span></span> <LoaderCircle className="motion-safe:animate-spin" /></> :
          <><span><span className="max-[370px]:sr-only">Enter </span>Demo Admin</span><ArrowUpRight /></>}
      </button>
      {error && <p role="alert" className="mt-2 max-w-48 rounded-xl bg-white p-2 text-sm text-red-800">{error}</p>}
    </div>
  );
}
