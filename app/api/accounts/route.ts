import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../lib/auth/currentUser";
import { createAccount, listAccounts } from "../../../lib/db/accountQueries";
import { isAccountType, parseAccountFields, parseAccountState, parseEntryDate } from "../../../lib/utils/accountInput";

function badRequest(error: string): NextResponse {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json(await listAccounts());
}

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !body.name || !body.type) return badRequest("name and type are required");
  if (!isAccountType(body.type)) return badRequest("Invalid account type");

  const fields = parseAccountFields(body, true);
  if ("error" in fields) return badRequest(fields.error);
  const state = parseAccountState(body.type, body);
  if ("error" in state) return badRequest(state.error);
  const date = parseEntryDate(body.date);
  if ("error" in date) return badRequest(date.error);

  const account = await createAccount(
    {
      name: fields.value.name!,
      type: body.type,
      institutionUrl: fields.value.institutionUrl ?? null,
      notes: fields.value.notes ?? null,
    },
    { ...state.value, date: date.value }
  );

  return NextResponse.json(account, { status: 201 });
}
