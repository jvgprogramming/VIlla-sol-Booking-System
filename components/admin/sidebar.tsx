"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronRight, CalendarDays, LayoutDashboard, ListChecks, CalendarPlus, Wrench, Users } from "lucide-react";
import { Brand } from "@/components/shared/brand";

export function Sidebar({ children }: { children: ReactNode }) {
  const path = usePathname();
  return <aside className="bg-white px-4 pt-4 lg:border-r lg:px-5 lg:py-0">
    <div className="flex flex-wrap items-center justify-between gap-3 lg:sticky lg:top-0 lg:min-h-screen lg:flex-col lg:items-stretch lg:justify-start lg:gap-6">
      <div className="flex items-center lg:min-h-24 lg:border-b"><Brand /></div>
      <nav className="order-last flex w-full flex-wrap gap-1 border-b pb-3 lg:order-none lg:flex-col lg:gap-1.5 lg:border-0" aria-label="Admin">
        <span className="mb-2 hidden px-3 text-xs font-medium tracking-wider text-muted-foreground uppercase lg:block">Menu</span>
        {([["/admin","Overview", LayoutDashboard], ["/admin/bookings","Bookings", ListChecks], ["/admin/calendar","Calendar", CalendarDays], ["/admin/new","New booking",CalendarPlus], ["/admin/maintenance","Maintenance",Wrench], ["/admin/guests","Guests",Users]] as const).map(([url,label,Icon]) =>
          <Link key={url} href={url} aria-current={path === url ? "page" : undefined}
            className={"nav-mark flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-[13px] font-medium max-lg:grow sm:px-3 sm:text-sm lg:justify-start lg:gap-3 " + (path === url ? "bg-accent text-primary" : "text-muted-foreground hover:bg-background")}>
            <Icon size={17} className="max-[370px]:hidden"/>{label}<ChevronRight size={15} className="ml-auto hidden lg:block"/>
          </Link>)}
        {children}
      </nav>
      <Link href="/" className="flex min-h-11 items-center gap-2 text-sm hover:underline lg:mt-auto lg:mb-6 lg:justify-between lg:border-t lg:border-border lg:pt-5">Guest view <ArrowUpRight size={17}/></Link>
    </div>
  </aside>;
}
