import { ReactNode } from "react";
import Brand from "../ui/Brand";

interface StatusPageProps {
  title: string;
  message: string;
  action: ReactNode;
}

export default function StatusPage({ title, message, action }: StatusPageProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Brand />
      <h1 className="mt-8 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 mb-6 max-w-md text-sm text-muted">{message}</p>
      {action}
    </main>
  );
}
