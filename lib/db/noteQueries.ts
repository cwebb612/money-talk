import { and, eq, isNotNull, SQL } from "drizzle-orm";
import { NoteDTO, sortNotes } from "../utils/notes";
import { isUuid } from "../utils/ids";
import connect from "./postgres";
import { accounts, notes, users } from "./schema";
import { accountExists as accountRowExists } from "./accountQueries";

interface NoteQuery {
  id?: string;
  accountId?: string;
  datedOnly?: boolean;
}

export async function findNotes(filter: NoteQuery = {}): Promise<NoteDTO[]> {
  const conditions: (SQL | undefined)[] = [
    filter.id ? eq(notes.id, filter.id) : undefined,
    filter.accountId ? eq(notes.accountId, filter.accountId) : undefined,
    filter.datedOnly ? isNotNull(notes.date) : undefined,
  ];

  const db = await connect();
  const rows = await db
    .select({ note: notes, accountName: accounts.name, authorName: users.username })
    .from(notes)
    .leftJoin(accounts, eq(accounts.id, notes.accountId))
    .leftJoin(users, eq(users.id, notes.authorId))
    .where(and(...conditions));

  return sortNotes(
    rows.map(({ note, accountName, authorName }) => ({
      _id: note.id,
      body: note.body,
      date: note.date,
      accountId: note.accountId,
      accountName,
      authorName,
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString(),
    }))
  );
}

export async function accountExists(accountId: unknown): Promise<boolean> {
  return isUuid(accountId) && (await accountRowExists(accountId));
}

export async function findNoteById(id: string): Promise<NoteDTO | null> {
  const [note] = await findNotes({ id });
  return note ?? null;
}

export async function insertNote(values: typeof notes.$inferInsert): Promise<string> {
  const db = await connect();
  const [note] = await db.insert(notes).values(values).returning({ id: notes.id });
  return note.id;
}

export async function updateNote(
  id: string,
  changes: Partial<Pick<typeof notes.$inferInsert, "body" | "date" | "accountId">>
): Promise<boolean> {
  const db = await connect();
  const updated = await db
    .update(notes)
    .set({ ...changes, updatedAt: new Date() })
    .where(eq(notes.id, id))
    .returning({ id: notes.id });
  return updated.length > 0;
}

export async function deleteNote(id: string): Promise<boolean> {
  const db = await connect();
  const deleted = await db.delete(notes).where(eq(notes.id, id)).returning({ id: notes.id });
  return deleted.length > 0;
}
