"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import AccountDetail from "../../../../components/accounts/AccountDetail";
import { AccountFormData } from "../../../../components/accounts/AccountForm";
import HoldingsPieChart from "../../../../components/accounts/HoldingsPieChart";
import AccountHistoryCard from "../../../../components/accounts/AccountHistoryCard";
import AccountReconcileCard from "../../../../components/accounts/AccountReconcileCard";
import AccountNotesCard from "../../../../components/notes/AccountNotesCard";
import { PageContainer, DashboardGrid, GridModule } from "../../../../components/ui/DashboardGrid";
import { BackLink } from "../../../../components/ui/PageHeader";
import ConfirmDialog from "../../../../components/ui/ConfirmDialog";
import { createNote } from "../../../../components/notes/noteApi";
import { NoteDTO } from "../../../../lib/utils/notes";

interface AccountData {
  _id: string;
  userId: string;
  name: string;
  type: "cash" | "investment" | "liability";
  institutionUrl?: string;
  notes?: string;
  balance?: number;
  holdings: { ticker: string; quantity: number; pricePerUnit: number }[];
  currentValue: number;
  createdAt: string;
  updatedAt: string;
}

export default function AccountDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [account, setAccount] = useState<AccountData | null>(null);
  const [chartData, setChartData] = useState<{ date: string; value: number }[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [notes, setNotes] = useState<NoteDTO[]>([]);
  const [loading, setLoading] = useState(true);

  function fetchNotes() {
    fetch(`/api/notes?accountId=${id}`)
      .then((r) => r.json())
      .then((data: NoteDTO[]) => setNotes(data))
      .catch(() => {});
  }

  function fetchHistory() {
    fetch(`/api/accounts/${id}/history`)
      .then((r) => r.json())
      .then((data: { date: string; value: number }[]) => {
        setChartData(data);
      })
      .catch(() => {});
  }

  useEffect(() => {
    fetch(`/api/accounts/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setAccount(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    fetchHistory();
    fetchNotes();
  }, [id]);

  async function handleUpdate({ chartNote, ...data }: AccountFormData) {
    const res = await fetch(`/api/accounts/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const json = await res.json();
      throw new Error(json.error ?? "Failed to update");
    }

    const updated = await res.json();
    setAccount(updated);
    fetchHistory();

    if (chartNote && data.recordedAt) {
      await createNote({ body: chartNote, date: data.recordedAt, accountId: id });
      fetchNotes();
    }
  }

  function handleHistoryChanged() {
    fetch(`/api/accounts/${id}`)
      .then((r) => r.json())
      .then((data) => setAccount(data))
      .catch(() => {});
    fetchHistory();
  }

  if (loading) {
    return (
      <PageContainer>
        <p className="py-8 text-center text-sm text-muted">Loading…</p>
      </PageContainer>
    );
  }

  if (!account) {
    return (
      <PageContainer>
        <BackLink />
        <p className="py-8 text-center text-sm text-muted">Account not found.</p>
      </PageContainer>
    );
  }

  async function handleRefreshPrices() {
    const res = await fetch(`/api/accounts/${id}/refresh-prices`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: new Date().toLocaleDateString("en-CA") }),
    });
    if (!res.ok) {
      const json = await res.json();
      throw new Error(json.error ?? "Failed to refresh prices");
    }
    const updated = await res.json();
    setAccount(updated);
    fetchHistory();
  }

  async function handleDelete() {
    setConfirmingDelete(true);
  }

  async function deleteAccount() {
    const res = await fetch(`/api/accounts/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error();
    router.push("/");
  }

  return (
    <PageContainer>
      <BackLink />
      <DashboardGrid>
        <GridModule span="main">
          <AccountDetail
            account={account}
            lastUpdated={chartData.length > 0 ? chartData[chartData.length - 1].date : null}
            chartData={chartData}
            notes={notes}
            onNotesChanged={fetchNotes}
          />
          <AccountReconcileCard
            account={account}
            onUpdate={handleUpdate}
            onRefreshPrices={handleRefreshPrices}
            onDelete={handleDelete}
          />
          <AccountNotesCard accountId={id} notes={notes} onChanged={fetchNotes} />
        </GridModule>
        <GridModule span="side">
          {account.type === "investment" && (
            <HoldingsPieChart holdings={account.holdings} />
          )}
          <AccountHistoryCard
            accountId={id}
            accountType={account.type}
            onChanged={handleHistoryChanged}
          />
        </GridModule>
      </DashboardGrid>

      <ConfirmDialog
        open={confirmingDelete}
        title="Delete account?"
        message={`Delete "${account.name}" and all of its history? This cannot be undone.`}
        confirmLabel="Delete Account"
        busyLabel="Deleting…"
        errorMessage="Could not delete the account. Try again."
        onConfirm={deleteAccount}
        onClose={() => setConfirmingDelete(false)}
      />
    </PageContainer>
  );
}
