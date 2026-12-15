import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../lib/auth/currentUser";
import { deleteAccount, findAccount, updateAccount } from "../../../../lib/db/accountQueries";
import { parseAccountFields, parseAccountState, parseEntryDate } from "../../../../lib/utils/accountInput";
import { isUuid } from "../../../../lib/utils/ids";

type RouteContext = { params: Promise<{ id: string }> };

function notFound(): NextResponse {
  return NextResponse.json({ error: "Account not found" }, { status: 404 });
}

function badRequest(error: string): NextResponse {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const account = await findAccount(id);
  return account ? NextResponse.json(account) : notFound();
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const account = await findAccount(id);
  if (!account) return notFound();

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Invalid request");

  const fields = parseAccountFields(body, false);
  if ("error" in fields) return badRequest(fields.error);

  let entry = null;
  if (body.balance !== undefined || body.holdings !== undefined) {
    const state = parseAccountState(account.type, body);
    if ("error" in state) return badRequest(state.error);
    const date = parseEntryDate(body.recordedAt);
    if ("error" in date) return badRequest(date.error);
    entry = { ...state.value, date: date.value };
  }

  const updated = await updateAccount(id, fields.value, entry);
  return updated ? NextResponse.json(updated) : notFound();
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!isUuid(id)) return notFound();
  return (await deleteAccount(id)) ? NextResponse.json({ ok: true }) : notFound();
}
