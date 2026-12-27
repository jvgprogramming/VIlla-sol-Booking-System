"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, X } from "lucide-react";
import { Brand } from "@/components/shared/brand";
import { LoginForm } from "./form";

const paths = {
  guest: "/login", signup: "/signup", staff: "/admin/login", staffSignup: "/admin/signup",
};
export type AuthMode = keyof typeof paths;

export function AuthDialog({ children, onDismiss }: { children: ReactNode; onDismiss?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function dismiss() {
    if (onDismiss) {
      ref.current?.close();
      onDismiss();
    } else router.replace("/");
  }

  return <dialog ref={ref} aria-label="Villa Sol account" className="auth-dialog panel w-[min(92vw,27rem)] text-left text-base font-normal text-foreground"
    onCancel={event => { event.preventDefault(); dismiss(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dismiss();
    }}>
    <div className="line mb-5">
      <Brand/>
      <button type="button" aria-label="Close" className="control px-0" onClick={dismiss}><X size={18}/></button>
    </div>
    {children}
    {!onDismiss && <Link className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary" href="/">
      <ArrowLeft size={16}/>Back to home
    </Link>}
  </dialog>;
}

export function AuthLink({ mode, className, children }: { mode: AuthMode; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState<AuthMode | null>(null);
  return <>
    <Link href={paths[mode]} className={className} aria-haspopup="dialog"
      onNavigate={event => { event.preventDefault(); setOpen(mode); }}>{children}</Link>
    {open && createPortal(<AuthDialog onDismiss={() => setOpen(null)}>
      <LoginForm key={open} mode={open} next={open === "guest" || open === "signup" ? "inline" : undefined} switchMode={setOpen}/>
    </AuthDialog>, document.body)}
  </>;
}
