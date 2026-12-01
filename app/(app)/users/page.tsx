"use client";

import { useEffect, useId, useState } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import { PageContainer } from "../../../components/ui/DashboardGrid";
import FormError from "../../../components/ui/FormError";
import Field from "../../../components/ui/Field";
import Input from "../../../components/ui/Input";
import { ListCardRows } from "../../../components/ui/ListCard";
import PageHeader from "../../../components/ui/PageHeader";

interface User {
  _id: string;
  username: string;
  createdAt: string;
  lastLoginAt: string | null;
}

function formatDate(iso: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

interface UserFieldsProps {
  title: string;
  username: string;
  password: string;
  passwordLabel: string;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
}

function UserFields({ title, username, password, passwordLabel, onUsernameChange, onPasswordChange }: UserFieldsProps) {
  const id = useId();
  return (
    <>
      <p className="text-sm font-medium">{title}</p>
      <div className="grid grid-cols-1 tablet:grid-cols-2 gap-4">
        <Field label="Username" htmlFor={`${id}-username`}>
          <Input id={`${id}-username`} autoFocus value={username} onChange={(e) => onUsernameChange(e.target.value)} />
        </Field>
        <Field label={passwordLabel} htmlFor={`${id}-password`}>
          <Input
            id={`${id}-password`}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
          />
        </Field>
      </div>
    </>
  );
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create form
  const [creating, setCreating] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Edit form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editPassword, setEditPassword] = useState("");

  useEffect(() => {
    fetch("/api/users")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setUsers(data.users);
          setCurrentUserId(data.currentUserId);
        }
        setLoading(false);
      });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: newUsername.trim(), password: newPassword }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Failed to create user.");
      return;
    }
    const created = await res.json();
    setUsers((prev) => [...prev, created]);
    setNewUsername("");
    setNewPassword("");
    setCreating(false);
  }

  function startEdit(user: User) {
    setEditingId(user._id);
    setEditUsername(user.username);
    setEditPassword("");
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditUsername("");
    setEditPassword("");
  }

  async function handleUpdate(e: React.FormEvent, id: string) {
    e.preventDefault();
    setError(null);
    const body: Record<string, string> = {};
    if (editUsername.trim()) body.username = editUsername.trim();
    if (editPassword) body.password = editPassword;

    const res = await fetch(`/api/users/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Failed to update user.");
      return;
    }
    const updated = await res.json();
    setUsers((prev) => prev.map((u) => (u._id === id ? updated : u)));
    cancelEdit();
  }

  async function handleDelete(id: string, username: string) {
    if (!confirm(`Delete user "${username}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u._id !== id));
    } else {
      const data = await res.json();
      setError(data.error ?? "Failed to delete user.");
    }
  }

  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Users"
        actions={
          !creating && (
            <Button
              onClick={() => {
                setCreating(true);
                setError(null);
              }}
            >
              + New User
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-6">
        {creating && (
          <Card>
            <form onSubmit={handleCreate} className="flex flex-col gap-4">
              <UserFields
                title="New user"
                username={newUsername}
                password={newPassword}
                passwordLabel="Password"
                onUsernameChange={setNewUsername}
                onPasswordChange={setNewPassword}
              />
              <div className="flex gap-2">
                <Button type="submit">Create</Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setCreating(false);
                    setNewUsername("");
                    setNewPassword("");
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
            <ListCardRows>
              {users.map((user) =>
                editingId === user._id ? (
                  <form key={user._id} onSubmit={(e) => handleUpdate(e, user._id)} className="flex flex-col gap-4 py-4">
                    <UserFields
                      title={`Editing ${user.username}`}
                      username={editUsername}
                      password={editPassword}
                      passwordLabel="New password (leave blank to keep)"
                      onUsernameChange={setEditUsername}
                      onPasswordChange={setEditPassword}
                    />
                    <div className="flex gap-2">
                      <Button type="submit">Save</Button>
                      <Button variant="ghost" onClick={cancelEdit}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div key={user._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        {user.username}
                        {user._id === currentUserId && <Badge>You</Badge>}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Joined {formatDate(user.createdAt)} · Last login {formatDate(user.lastLoginAt)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" onClick={() => startEdit(user)}>
                        Edit
                      </Button>
                      <Button
                        variant="dangerOutline"
                        size="sm"
                        onClick={() => handleDelete(user._id, user.username)}
                        disabled={user._id === currentUserId}
                        title={user._id === currentUserId ? "Cannot delete your own account" : undefined}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                )
              )}
            </ListCardRows>
          </Card>
        )}
      </div>
    </PageContainer>
  );
}
