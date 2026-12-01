"use client";

import { useState } from "react";
import Drawer from "../ui/Drawer";
import { LABEL_CLASS } from "../ui/Field";
import NoteForm from "./NoteForm";
import NoteItem from "./NoteItem";
import { createNote } from "./noteApi";
import { formatDate } from "../../lib/utils/format";
import { NoteDTO } from "../../lib/utils/notes";

interface ChartNotesDrawerProps {
  date: string | null;
  notes: NoteDTO[];
  accountId?: string;
  onClose: () => void;
  onChanged: () => void;
}

export default function ChartNotesDrawer({ date, notes, accountId, onClose, onChanged }: ChartNotesDrawerProps) {
  const [formKey, setFormKey] = useState(0);

  return (
    <Drawer open={date !== null} onClose={onClose} title={date ? formatDate(date) : ""}>
      {date && (
        <div className="flex flex-col gap-4">
          {notes.length > 0 && (
            <div className="-mt-3 divide-y divide-border border-b border-border">
              {notes.map((note) => (
                <NoteItem key={note._id} note={note} onChanged={onChanged} />
              ))}
            </div>
          )}
          <div>
            <p className={`mb-1.5 ${LABEL_CLASS}`}>Add a note</p>
            <NoteForm
              key={`${date}-${formKey}`}
              initial={{ date }}
              autoFocus={notes.length === 0}
              submitLabel="Add Note"
              placeholder="What happened around this date?"
              onSubmit={async (values) => {
                await createNote({ ...values, accountId: accountId ?? null });
                setFormKey((k) => k + 1);
                onChanged();
              }}
            />
          </div>
        </div>
      )}
    </Drawer>
  );
}
