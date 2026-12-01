"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "../ui/Button";
import FormError from "../ui/FormError";
import Modal from "../ui/Modal";

interface SignOutDialogProps {
  onClose: () => void;
}

export default function SignOutDialog({ onClose }: SignOutDialogProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSignOut() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error();
      router.push("/login");
    } catch {
      setError("Could not sign out. Try again.");
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Sign out?" width={400}>
      <div className="flex flex-col gap-5">
        <p className="text-sm text-muted">Are you sure you want to sign out of Money Talk?</p>
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={handleSignOut} disabled={busy} autoFocus>
            {busy ? "Signing out…" : "Sign Out"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
