"use client";

import { useRouter } from "next/navigation";
import ConfirmDialog from "../ui/ConfirmDialog";

interface SignOutDialogProps {
  onClose: () => void;
}

export default function SignOutDialog({ onClose }: SignOutDialogProps) {
  const router = useRouter();

  async function handleSignOut() {
    const res = await fetch("/api/auth/logout", { method: "POST" });
    if (!res.ok) throw new Error();
    router.push("/login");
  }

  return (
    <ConfirmDialog
      open
      title="Sign out?"
      message="Are you sure you want to sign out of Money Talk?"
      confirmLabel="Sign Out"
      busyLabel="Signing out…"
      tone="primary"
      errorMessage="Could not sign out. Try again."
      onConfirm={handleSignOut}
      onClose={onClose}
    />
  );
}
