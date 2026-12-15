import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../lib/auth/currentUser";
import { accountExists, deleteNote, findNoteById, updateNote } from "../../../../lib/db/noteQueries";
import { isUuid } from "../../../../lib/utils/ids";
import { validateNoteBody } from "../../../../lib/utils/notes";
import { isDateString } from "../../../../lib/utils/filters";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Note not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));

  if (body.body !== undefined) {
    const bodyError = validateNoteBody(body.body);
    if (bodyError) return NextResponse.json({ error: bodyError }, { status: 400 });
  }
  if (body.date != null && !isDateString(body.date)) {
    return NextResponse.json({ error: "date must be YYYY-MM-DD" }, { status: 400 });
  }

  if (body.accountId != null && !(await accountExists(body.accountId))) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  const updated = await updateNote(id, {
    ...(body.body !== undefined ? { body: body.body.trim() } : {}),
    ...(body.date !== undefined ? { date: body.date } : {}),
    ...(body.accountId !== undefined ? { accountId: body.accountId || null } : {}),
  });
  if (!updated) return NextResponse.json({ error: "Note not found" }, { status: 404 });

  return NextResponse.json(await findNoteById(id));
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Note not found" }, { status: 404 });
  if (!(await deleteNote(id))) return NextResponse.json({ error: "Note not found" }, { status: 404 });

  return NextResponse.json({ ok: true });
}
