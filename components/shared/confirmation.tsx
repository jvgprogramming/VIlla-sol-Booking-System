"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";


type Props = {
  title: string; action: string; children: ReactNode; danger?: boolean;
  disabled?: boolean; onBack: () => void; onConfirm: () => void;
};

export function Confirmation({ title, action, children, danger, disabled, onBack, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    // Native modal stacking keeps the booking details inert and restores focus on close.
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function back() {
    ref.current?.close();
    onBack();
  }

  return <dialog ref={ref} className="transaction-dialog panel text-foreground" role="alertdialog"
    aria-labelledby={id} aria-describedby={id + "-body"}
    onCancel={event => { event.preventDefault(); back(); }}>
    <h2 id={id} className="text-[1.375rem] leading-tight font-semibold tracking-tight">{title}</h2>
    <div id={id + "-body"} className="mt-2 mb-5 space-y-4 text-sm leading-normal wrap-anywhere">{children}</div>
    <div className="flex flex-wrap justify-end gap-2">
      <button className="control" type="button" onClick={back}>Go back</button>
      <button className={"cta " + (danger ? "danger" : "")} type="button" disabled={disabled}
        onClick={() => { ref.current?.close(); onConfirm(); }}>{action}</button>
    </div>
  </dialog>;
}
