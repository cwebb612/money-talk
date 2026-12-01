"use client";

import { useEffect, useRef, useState } from "react";
import Card, { CardTitle } from "../ui/Card";
import NoteForm from "./NoteForm";
import NoteItem from "./NoteItem";
import { createNote } from "./noteApi";
import { todayString } from "../../lib/utils/filters";
import { NoteDTO } from "../../lib/utils/notes";

interface AccountNotesCardProps {
  accountId: string;
  notes: NoteDTO[];
  onChanged: () => void;
}

export default function AccountNotesCard({ accountId, notes, onChanged }: AccountNotesCardProps) {
  const [composerKey, setComposerKey] = useState(0);
  const feedRef = useRef<HTMLDivElement>(null);
  const feed = [...notes].reverse();

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [notes]);

  return (
    <Card>
      <CardTitle>Notes</CardTitle>

      {notes.length === 0 ? (
        <p className="mt-3 mb-4 text-sm text-muted">
          No notes for this account yet.
        </p>
      ) : (
        <div ref={feedRef} className="mt-2 mb-4 max-h-105 divide-y divide-border overflow-y-auto border-b border-border pr-2">
          {feed.map((note) => (
            <NoteItem key={note._id} note={note} onChanged={onChanged} showAccount={false} />
          ))}
        </div>
      )}

      <NoteForm
        key={composerKey}
        initial={{ date: todayString() }}
        submitLabel="Add Note"
        placeholder="Write a note about this account…"
        onSubmit={async (values) => {
          await createNote({ ...values, accountId });
          setComposerKey((k) => k + 1);
          onChanged();
        }}
      />
    </Card>
  );
}
