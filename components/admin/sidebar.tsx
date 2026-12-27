"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Ellipsis, X, CalendarDays, LayoutGrid, BookOpen, CalendarPlus, Wrench, Users, House, UserCheck, CircleUserRound } from "lucide-react";
import { ThemePicker } from "./theme-picker";
import { Brand } from "@/components/shared/brand";
import { SignOutButton } from "@/components/shared/sign-out-button";

const items = [
  ["/admin","Overview", LayoutGrid], ["/admin/bookings","Bookings",BookOpen],
  ["/admin/calendar","Calendar",CalendarDays], ["/admin/new","New booking",CalendarPlus],
  ["/admin/guests","Guests",Users], ["/admin/maintenance","Maintenance",Wrench],
] as const;

export function OwnerLink({ count }: { count: number }) {
  return <Link href="/admin/team" aria-current={usePathname() === "/admin/team" ? "page" : undefined}
    className="rail-item" aria-label="Staff access" data-tip="Staff access">
    <UserCheck/>{count > 0 && <span className="rail-count">{count}</span>}
    <span className="rail-label">Staff</span>
  </Link>;
}

export function Sidebar({ children }: { children: ReactNode }) {
  const path = usePathname();
  const active = path === "/admin/team" ? items.length : items.findIndex(([url]) => path === url);
  const [expanded, setExpanded] = useState(false);
  return <aside className="admin-aside">
    <Link href="/" className="rail-sun" aria-label="Villa Sol home"><Brand/></Link>
    <nav className="admin-rail" style={{ "--active": active } as CSSProperties} data-expanded={expanded} aria-label="Admin" onClick={event => {
      if ((event.target as Element).closest("a")) setExpanded(false);
    }}>
      {items.map(([url,label,Icon]) => <Link key={url} href={url} aria-current={path === url ? "page" : undefined}
        aria-label={label} data-tip={label} className="rail-item">
        <Icon/><span className="rail-label">{label}</span>
      </Link>)}
      <button type="button" className="rail-item rail-toggle" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
        {expanded ? <X/> : <Ellipsis/>}<span className="rail-label">{expanded ? "Less" : "More"}</span>
      </button>
      {children}
      <div className="rail-spacer"/>
      <ThemePicker/>
      <Link href="/" className="rail-item" aria-label="Guest view" data-tip="Guest view"><House/><span className="rail-label">Guest view</span></Link>
      <Link href="/account" className="rail-item" aria-label="My account" data-tip="My account"><CircleUserRound/><span className="rail-label">Account</span></Link>
      <SignOutButton compact/>
    </nav>
  </aside>;
}
