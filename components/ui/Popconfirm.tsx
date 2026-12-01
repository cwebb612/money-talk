"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import Button from "./Button";

interface PopconfirmProps {
  title: string;
  onConfirm: () => void | Promise<void>;
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
}

export default function Popconfirm({
  title,
  onConfirm,
  children,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
}: PopconfirmProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  async function handleConfirm() {
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={ref} className="relative inline-block">
      <div onClick={() => setOpen((o) => !o)}>{children}</div>

      {open && (
        <div className="overlay-surface absolute bottom-full right-0 z-200 mb-2 w-56 p-3">
          <p className="mb-3 text-sm">{title}</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={busy}>
              {cancelLabel}
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirm} disabled={busy}>
              {busy ? "…" : confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
