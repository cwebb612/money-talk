"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Brand from "../../../components/ui/Brand";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import Field from "../../../components/ui/Field";
import FormError from "../../../components/ui/FormError";
import Input from "../../../components/ui/Input";

function lockoutMessage(retryAfter: string | null): string {
  const minutes = Math.max(1, Math.ceil(Number(retryAfter) / 60) || 15);
  return `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const username = form.get("username") as string;
    const password = form.get("password") as string;

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    setLoading(false);

    if (res.ok) {
      router.push("/");
    } else {
      setError(res.status === 429 ? lockoutMessage(res.headers.get("Retry-After")) : "Invalid username or password");
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4">
      <Brand />
      <Card className="w-full max-w-sm">
        <h1 className="mb-5 text-lg font-semibold tracking-tight">Sign in</h1>
        <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field label="Username" htmlFor="username">
            <Input id="username" name="username" type="text" autoComplete="username" required />
          </Field>
          <Field label="Password" htmlFor="password">
            <Input id="password" name="password" type="password" autoComplete="current-password" required />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={loading}>
            {loading ? "Signing in…" : "Sign In"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
