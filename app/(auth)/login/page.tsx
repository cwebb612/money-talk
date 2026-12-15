"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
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
    <main className="flex min-h-screen items-center justify-center px-4">
      <Card padded={false} className="w-full max-w-sm rounded-xl p-8">
        <h1 className="mb-6 text-center text-2xl font-bold tracking-tight text-accent">Money Talk</h1>
        <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            name="username"
            type="text"
            placeholder="Username"
            aria-label="Username"
            autoComplete="username"
            required
            className="h-10"
          />
          <Input
            name="password"
            type="password"
            placeholder="Password"
            aria-label="Password"
            autoComplete="current-password"
            required
            className="h-10"
          />
          <FormError message={error} />
          <Button type="submit" disabled={loading} className="h-10 w-full">
            {loading ? "Signing in…" : "Sign In"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
