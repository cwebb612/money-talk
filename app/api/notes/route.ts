import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../lib/auth/currentUser";
import { accountExists, findNotes, findNoteById, insertNote } from "../../../lib/db/noteQueries";
import { isUuid } from "../../../lib/utils/ids";
import { validateNoteBody } from "../../../lib/utils/notes";
import { isDateString } from "../../../lib/utils/filters";

export async function GET(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accountId = request.nextUrl.searchParams.get("accountId") ?? undefined;
  if (accountId && !isUuid(accountId)) {
    return NextResponse.json({ error: "Invalid accountId" }, { status: 400 });
  }

  return NextResponse.json(await findNotes({ accountId }));
}

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));

  const bodyError = validateNoteBody(body.body);
  if (bodyError) return NextResponse.json({ error: bodyError }, { status: 400 });

  if (body.date != null && !isDateString(body.date)) {
    return NextResponse.json({ error: "date must be YYYY-MM-DD" }, { status: 400 });
  }

  if (body.accountId != null && !(await accountExists(body.accountId))) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  const id = await insertNote({
    body: body.body.trim(),
    date: body.date ?? null,
    accountId: body.accountId ?? null,
    authorId: userId,
  });

  return NextResponse.json(await findNoteById(id), { status: 201 });
}
