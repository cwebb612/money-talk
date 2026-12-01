"use client";

import { ReactNode, useEffect, useId } from "react";
import { X } from "lucide-react";
import IconButton from "./IconButton";

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className: string;
  panelClassName: string;
  panelWidth: string;
}

export default function Overlay({ open, onClose, title, children, className, panelClassName, panelWidth }: OverlayProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={`fixed inset-0 z-100 flex ${className}`}>
      <div onClick={onClose} className="absolute inset-0 bg-scrim" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex flex-col border-border bg-card shadow-overlay ${panelClassName}`}
        style={{ width: panelWidth }}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-border">
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          <IconButton label="Close" onClick={onClose} className="-mr-2">
            <X size={18} />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
