"use client";

import { ReactNode, useState } from "react";
import Button from "./Button";
import FormError from "./FormError";
import Modal from "./Modal";

export class ConfirmActionError extends Error {}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  tone?: "danger" | "primary";
  errorMessage?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  busyLabel = "Working…",
  tone = "danger",
  errorMessage = "Something went wrong. Try again.",
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function close() {
    if (busy) return;
    setError("");
    onClose();
  }

  async function handleConfirm() {
    setError("");
    setBusy(true);
    try {
      await onConfirm();
      setBusy(false);
      onClose();
    } catch (e) {
      setError(e instanceof ConfirmActionError && e.message ? e.message : errorMessage);
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={close} title={title} width={400}>
      <div className="flex flex-col gap-5">
        <p className="text-sm text-muted">{message}</p>
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button variant={tone} onClick={handleConfirm} disabled={busy} autoFocus>
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
