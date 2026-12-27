import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { resort } from "@/config/resort.config";
import "./globals.css";
import "@fontsource-variable/inter/standard.css";
import { Toaster } from "sonner";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { AccountNotice } from "@/components/shared/account-notice";
import { noticeCookie } from "@/lib/account-notices";

async function AccountFeedback() {
  const value = (await cookies()).get(noticeCookie)?.value;
  return value ? <AccountNotice value={value}/> : null;
}

export const metadata: Metadata = {
  title: `${resort.name} ${resort.category} | ${resort.location}`,
  description: "Check availability and book a private stay at Villa Sol in Tagaytay.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const { forest, sand, ivory } = resort.colors;
  return (
    <html lang="en" style={{ "--forest": forest, "--sand": sand, "--ivory": ivory } as CSSProperties}>
      <body>
        {children}
        <Toaster closeButton richColors duration={3500} position="top-center" visibleToasts={3}
          offset={24} mobileOffset={16} containerAriaLabel="Notifications"/>
        <Suspense fallback={null}><AccountFeedback/></Suspense>
      </body>
    </html>
  );
}
