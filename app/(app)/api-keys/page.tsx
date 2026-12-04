"use client";

import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { PageContainer } from "../../../components/ui/DashboardGrid";
import FormError from "../../../components/ui/FormError";
import Field from "../../../components/ui/Field";
import Input from "../../../components/ui/Input";
import { ListCardEmpty, ListCardRows } from "../../../components/ui/ListCard";
import PageHeader from "../../../components/ui/PageHeader";
import { TEXT_LINK_CLASS } from "../../../components/ui/TextButton";
import { formatTimestamp } from "../../../lib/utils/format";

interface ApiKey {
  _id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

function formatDate(iso: string | null): string {
  return iso ? formatTimestamp(iso) : "Never";
}

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newKeyValue, setNewKeyValue] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);

  useEffect(() => {
    fetch("/api/keys")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setKeys(data);
        setLoading(false);
      });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setError(null);
    const res = await fetch("/api/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim() }),
    });
    if (!res.ok) {
      setError("Failed to create key.");
      return;
    }
    const created = await res.json();
    setNewKeyValue(created.key);
    setNewName("");
    setCreating(false);
    setKeys((prev) => [
      { _id: created._id, name: created.name, prefix: created.prefix, createdAt: created.createdAt, lastUsedAt: null },
      ...prev,
    ]);
  }

  async function revokeKey(key: ApiKey) {
    const res = await fetch(`/api/keys/${key._id}`, { method: "DELETE" });
    if (!res.ok) throw new Error();
    setKeys((prev) => prev.filter((k) => k._id !== key._id));
  }

  async function handleCopy() {
    if (!newKeyValue) return;
    await navigator.clipboard.writeText(newKeyValue);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <PageContainer width="narrow">
      <PageHeader
        title="API Keys"
        description={
          <>
            Use these keys to access the{" "}
            <a href="/api-doc" target="_blank" rel="noreferrer" className={TEXT_LINK_CLASS}>
              Money Talk API
            </a>
            .
          </>
        }
        actions={
          !creating && (
            <Button
              onClick={() => {
                setCreating(true);
                setNewKeyValue(null);
                setError(null);
              }}
            >
              + New Key
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-6">
        {newKeyValue && (
          <div role="status" className="rounded-lg border border-positive/40 bg-positive/10 p-5">
            <p className="mb-1 text-sm font-medium text-positive">Key created.</p>
            <p className="mb-3 text-sm text-muted">Copy this key now. You will not see it again.</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 rounded-md border border-border bg-card px-3 py-2 font-mono text-xs break-all">
                {newKeyValue}
              </code>
              <Button variant="secondary" size="sm" onClick={handleCopy}>
                {copied ? "Copied!" : "Copy"}
              </Button>
            </div>
            <Button variant="ghost" size="sm" className="mt-3" onClick={() => setNewKeyValue(null)}>
              I saved the key
            </Button>
          </div>
        )}

        {creating && (
          <Card>
            <form onSubmit={handleCreate} className="flex flex-col gap-4">
              <Field label="Key name" htmlFor="key-name">
                <Input
                  id="key-name"
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Home automation"
                />
              </Field>
              <div className="flex gap-2">
                <Button type="submit">Create</Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setCreating(false);
                    setNewName("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}

        <FormError message={error} />

        {loading ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : (
          <Card padded={false}>
            {keys.length === 0 ? (
              <ListCardEmpty>No API keys yet. Create one to start using the API.</ListCardEmpty>
            ) : (
              <ListCardRows>
                {keys.map((key) => (
                  <div key={key._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{key.name}</p>
                      <p className="mt-0.5 font-mono text-xs text-muted">{key.prefix}…</p>
                    </div>
                    <div className="text-xs text-muted tablet:ml-auto tablet:text-right">
                      <p>Created {formatDate(key.createdAt)}</p>
                      <p>Last used {formatDate(key.lastUsedAt)}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="dangerOutline"
                        size="sm"
                        onClick={() => setRevoking(key)}
                      >
                        Revoke
                      </Button>
                    </div>
                  </div>
                ))}
              </ListCardRows>
            )}
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={revoking !== null}
        title="Revoke API key?"
        message={`Revoke "${revoking?.name}"? Any app that uses this key loses access immediately.`}
        confirmLabel="Revoke Key"
        busyLabel="Revoking…"
        errorMessage="Could not revoke the key. Try again."
        onConfirm={() => revokeKey(revoking!)}
        onClose={() => setRevoking(null)}
      />
    </PageContainer>
  );
}
