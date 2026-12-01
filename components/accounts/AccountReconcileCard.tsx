"use client";

import { useState } from "react";
import Button from "../ui/Button";
import Card, { CardTitle } from "../ui/Card";
import IconButton from "../ui/IconButton";
import AccountForm, { AccountFormData } from "./AccountForm";
import { AccountType } from "../../lib/db/models/account";
import { X } from "lucide-react";

interface ReconcileAccount {
  name: string;
  type: AccountType;
  institutionUrl?: string;
  notes?: string;
  balance?: number;
  holdings: { ticker: string; quantity: number; pricePerUnit: number }[];
}

interface AccountReconcileCardProps {
  account: ReconcileAccount;
  onUpdate: (data: AccountFormData) => Promise<void>;
  onRefreshPrices: () => Promise<void>;
  onDelete: () => Promise<void>;
}

export default function AccountReconcileCard({ account, onUpdate, onRefreshPrices, onDelete }: AccountReconcileCardProps) {
  const [editing, setEditing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const isInvestment = account.type === "investment";

  async function handleRefreshPrices() {
    setRefreshing(true);
    try {
      await onRefreshPrices();
    } finally {
      setRefreshing(false);
    }
  }

  async function handleUpdate(data: AccountFormData) {
    await onUpdate(data);
    setEditing(false);
  }

  function cancelEditing() {
    setEditing(false);
  }

  return (
    <Card>
      <div className="mb-4 flex min-h-8 flex-wrap items-center justify-between gap-3">
        <CardTitle>{editing ? "Edit Account" : "Reconcile"}</CardTitle>
        {editing ? (
          <IconButton label="Cancel" onClick={cancelEditing} className="-mr-2">
            <X size={18} />
          </IconButton>
        ) : (
          <div className="flex items-center gap-2">
            {isInvestment && (
              <Button variant="secondary" size="sm" onClick={handleRefreshPrices} disabled={refreshing}>
                {refreshing ? "Refreshing…" : "Refresh Prices"}
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              Update Account
            </Button>
          </div>
        )}
      </div>
      {editing ? (
        <AccountForm
          initial={{
            name: account.name,
            type: account.type,
            institutionUrl: account.institutionUrl ?? "",
            notes: account.notes ?? "",
            balance: account.balance ?? 0,
            holdings: account.holdings ?? [],
          }}
          onSubmit={handleUpdate}
          onDelete={onDelete}
          submitLabel="Save Changes"
          showDateField
        />
      ) : (
        <p className="text-sm text-muted">
          Click &ldquo;Update Account&rdquo; to reconcile this account.
        </p>
      )}
    </Card>
  );
}
