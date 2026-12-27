"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { noticeCookie, notices } from "@/lib/account-notices";

export function AccountNotice({ value }: { value: string }) {
  useEffect(() => {
    // Consume once, even if React replays the effect or restores a cached layout.
    const entry = noticeCookie + "=" + value;
    if (!document.cookie.split(/;\s*/).includes(entry)) return;
    document.cookie = noticeCookie + "=; Max-Age=0; Path=/; SameSite=Lax";
    const [code] = value.split(".");
    if (!Object.hasOwn(notices, code)) return;
    toast.success(notices[code as keyof typeof notices], { id: value });
  }, [value]);
  return null;
}
