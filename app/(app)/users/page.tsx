"use client";

import { useEffect, useId, useState } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import ConfirmDialog, { ConfirmActionError } from "../../../components/ui/ConfirmDialog";
import { PageContainer } from "../../../components/ui/DashboardGrid";
import FormError from "../../../components/ui/FormError";
import Field from "../../../components/ui/Field";
import Input from "../../../components/ui/Input";
import { ListCardRows } from "../../../components/ui/ListCard";
import PageHeader from "../../../components/ui/PageHeader";
import Select from "../../../components/ui/Select";
import PasswordChecklist from "../../../components/users/PasswordChecklist";
import { formatTimestamp } from "../../../lib/utils/format";

type Role = "admin" | "member";

interface User {
  _id: string;
  username: string;
  role: Role;
  createdAt: string;
  lastLoginAt: string | null;
}

interface UserDraft {
  username: string;
  password: string;
  currentPassword: string;
  role: Role;
}

const EMPTY_DRAFT: UserDraft = { username: "", password: "", currentPassword: "", role: "member" };

const ROLE_OPTIONS = [
  { value: "member", label: "Member" },
  { value: "admin", label: "Admin" },
];

function formatDate(iso: string | null): string {
  return iso ? formatTimestamp(iso) : "Never";
}

interface UserFieldsProps {
  title: string;
  draft: UserDraft;
  passwordLabel: string;
  showRole: boolean;
  askCurrentPassword: boolean;
  onChange: (draft: UserDraft) => void;
}

function UserFields({ title, draft, passwordLabel, showRole, askCurrentPassword, onChange }: UserFieldsProps) {
  const id = useId();
  const set = (patch: Partial<UserDraft>) => onChange({ ...draft, ...patch });
  return (
    <>
      <p className="text-sm font-medium">{title}</p>
      <div className="grid grid-cols-1 tablet:grid-cols-2 gap-4">
        <Field label="Username" htmlFor={`${id}-username`}>
          <Input
            id={`${id}-username`}
            autoFocus
            autoComplete="username"
            value={draft.username}
            onChange={(e) => set({ username: e.target.value })}
          />
        </Field>
        {showRole && (
          <Field label="Role" htmlFor={`${id}-role`}>
            <Select id={`${id}-role`} value={draft.role} options={ROLE_OPTIONS} onChange={(role) => set({ role: role as Role })} />
          </Field>
        )}
        {askCurrentPassword && draft.password && (
          <Field label="Current password" htmlFor={`${id}-current`}>
            <Input
              id={`${id}-current`}
              type="password"
              autoComplete="current-password"
              value={draft.currentPassword}
              onChange={(e) => set({ currentPassword: e.target.value })}
            />
          </Field>
        )}
        <Field label={passwordLabel} htmlFor={`${id}-password`}>
          <Input
            id={`${id}-password`}
            type="password"
            autoComplete="new-password"
            value={draft.password}
            onChange={(e) => set({ password: e.target.value })}
          />
        </Field>
      </div>
      {draft.password && <PasswordChecklist password={draft.password} username={draft.username} />}
    </>
  );
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [newDraft, setNewDraft] = useState<UserDraft>(EMPTY_DRAFT);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<UserDraft>(EMPTY_DRAFT);

  const [deleting, setDeleting] = useState<User | null>(null);

  useEffect(() => {
    fetch("/api/users")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setUsers(data.users);
          setCurrentUserId(data.currentUserId);
          setIsAdmin(data.currentUserRole === "admin");
        }
        setLoading(false);
      });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: newDraft.username.trim(), password: newDraft.password, role: newDraft.role }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Failed to create user.");
      return;
    }
    setUsers((prev) => [...prev, data]);
    setNewDraft(EMPTY_DRAFT);
    setCreating(false);
  }

  function startEdit(user: User) {
    setEditingId(user._id);
    setEditDraft({ ...EMPTY_DRAFT, username: user.username, role: user.role });
    setError(null);
    setNotice(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft(EMPTY_DRAFT);
  }

  async function handleUpdate(e: React.FormEvent, user: User) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const isSelf = user._id === currentUserId;
    const body: Record<string, string> = {};
    if (editDraft.username.trim()) body.username = editDraft.username.trim();
    if (editDraft.password) {
      body.password = editDraft.password;
      if (isSelf) body.currentPassword = editDraft.currentPassword;
    }
    if (isAdmin && editDraft.role !== user.role) body.role = editDraft.role;

    const res = await fetch(`/api/users/${user._id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Failed to update user.");
      return;
    }
    setUsers((prev) => prev.map((u) => (u._id === user._id ? data : u)));
    if (isSelf && data.role !== "admin") setIsAdmin(false);
    if (editDraft.password && !isSelf) setNotice(`Password changed. ${data.username} is signed out on all devices.`);
    cancelEdit();
  }

  async function deleteUser(user: User) {
    const res = await fetch(`/api/users/${user._id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.error) throw new ConfirmActionError(data.error);
      throw new Error();
    }
    setUsers((prev) => prev.filter((u) => u._id !== user._id));
  }

  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Users"
        description={isAdmin ? undefined : "Only an admin can add, remove or change other users."}
        actions={
          isAdmin &&
          !creating && (
            <Button
              onClick={() => {
                setCreating(true);
                setError(null);
                setNotice(null);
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
                draft={newDraft}
                passwordLabel="Password"
                showRole
                askCurrentPassword={false}
                onChange={setNewDraft}
              />
              <div className="flex gap-2">
                <Button type="submit">Create</Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setCreating(false);
                    setNewDraft(EMPTY_DRAFT);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}

        <FormError message={error} />
        {notice && (
          <p role="status" className="text-sm text-positive">
            {notice}
          </p>
        )}

        {loading ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : (
          <Card padded={false}>
            <ListCardRows>
              {users.map((user) => {
                const isSelf = user._id === currentUserId;
                const canEdit = isAdmin || isSelf;
                return editingId === user._id ? (
                  <form key={user._id} onSubmit={(e) => handleUpdate(e, user)} className="flex flex-col gap-4 py-4">
                    <UserFields
                      title={`Editing ${user.username}`}
                      draft={editDraft}
                      passwordLabel="New password (leave blank to keep)"
                      showRole={isAdmin}
                      askCurrentPassword={isSelf}
                      onChange={setEditDraft}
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
                        {user.role === "admin" && <Badge>Admin</Badge>}
                        {isSelf && <Badge>You</Badge>}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Joined {formatDate(user.createdAt)} · Last login {formatDate(user.lastLoginAt)}
                      </p>
                    </div>
                    {canEdit && (
                      <div className="flex gap-2">
                        <Button variant="secondary" size="sm" onClick={() => startEdit(user)}>
                          Edit
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="dangerOutline"
                            size="sm"
                            onClick={() => {
                              setNotice(null);
                              setDeleting(user);
                            }}
                            disabled={isSelf}
                            title={isSelf ? "Cannot delete your own account" : undefined}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </ListCardRows>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete user?"
        message={`Delete "${deleting?.username}"? Their API keys are revoked too. This cannot be undone.`}
        confirmLabel="Delete User"
        busyLabel="Deleting…"
        errorMessage="Could not delete the user. Try again."
        onConfirm={() => deleteUser(deleting!)}
        onClose={() => setDeleting(null)}
      />
    </PageContainer>
  );
}
