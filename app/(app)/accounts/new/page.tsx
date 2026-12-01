"use client";

import { useRouter } from "next/navigation";
import AccountForm, { AccountFormData } from "../../../../components/accounts/AccountForm";
import Card from "../../../../components/ui/Card";
import { PageContainer } from "../../../../components/ui/DashboardGrid";
import PageHeader from "../../../../components/ui/PageHeader";

export default function NewAccountPage() {
  const router = useRouter();

  async function handleSubmit(data: AccountFormData) {
    const res = await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, date: new Date().toLocaleDateString("en-CA") }),
    });

    if (!res.ok) {
      const json = await res.json();
      throw new Error(json.error ?? "Failed to create account");
    }

    router.push("/");
  }

  return (
    <PageContainer width="narrow">
      <PageHeader title="Add Account" showBack />
      <Card>
        <AccountForm onSubmit={handleSubmit} submitLabel="Create Account" />
      </Card>
    </PageContainer>
  );
}
