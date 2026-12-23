import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { resort } from "@/config/resort.config";
import "./globals.css";
import "@fontsource-variable/inter/standard.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: `${resort.name} ${resort.category} | ${resort.location}`,
  description: "A fictional private resort demo by Alipato Solutions.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const { forest, sand, ivory } = resort.colors;
  return (
    <html lang="en" style={{ "--forest": forest, "--sand": sand, "--ivory": ivory } as CSSProperties}>
      <body>{children}<Toaster closeButton duration={6000} position="top-center" toastOptions={{ style: { color: "#183d34", background: "#ffffff" } }} /></body>
    </html>
  );
}
