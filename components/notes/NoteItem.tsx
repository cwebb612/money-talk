"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import IconButton from "../ui/IconButton";
import NoteForm from "./NoteForm";
import { AccountOption } from "../accounts/useAccountOptions";
import { deleteNote, updateNote } from "./noteApi";
import { formatDate } from "../../lib/utils/format";
import { NoteDTO } from "../../lib/utils/notes";

interface NoteItemProps {
  note: NoteDTO;
  onChanged: () => void;
  showAccount?: boolean;
  accounts?: AccountOption[];
}

export default function NoteItem({ note, onChanged, showAccount = true, accounts }: NoteItemProps) {
  const [editing, setEditing] = useState(false);

  const meta = [
    note.date ? formatDate(note.date) : "No date",
    showAccount ? note.accountName : null,
    note.authorName,
  ].filter(Boolean);

  if (editing) {
    return (
      <div className="py-4">
        <NoteForm
          initial={{ body: note.body, date: note.date, accountId: note.accountId }}
          accounts={accounts}
          autoFocus
          onSubmit={async (values) => {
            await updateNote(note._id, values);
            setEditing(false);
            onChanged();
          }}
          onCancel={() => setEditing(false)}
          onDelete={async () => {
            await deleteNote(note._id);
            onChanged();
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="text-sm whitespace-pre-wrap break-words">
          {note.body}
        </p>
        {meta.length > 0 && (
          <p className="mt-1 text-xs text-muted">{meta.join(" · ")}</p>
        )}
      </div>
      <IconButton label="Edit note" onClick={() => setEditing(true)} className="-mr-2">
        <Pencil size={14} />
      </IconButton>
    </div>
  );
}
