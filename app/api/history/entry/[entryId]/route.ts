import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "../../../../../lib/auth/currentUser";
import { deleteHistoryEntry, findHistoryEntry, toHistoryEntryDTO, updateHistoryEntry } from "../../../../../lib/db/historyQueries";
import { Holding } from "../../../../../lib/types/account";
import { isFiniteNumber, parseHoldings } from "../../../../../lib/utils/holdings";
import { isUuid } from "../../../../../lib/utils/ids";
import { calculateAccountValue } from "../../../../../lib/utils/money";

type RouteContext = { params: Promise<{ entryId: string }> };

function notFound(): NextResponse {
  return NextResponse.json({ error: "History entry not found" }, { status: 404 });
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { entryId } = await params;
  if (!isUuid(entryId)) return notFound();

  const found = await findHistoryEntry(entryId);
  if (!found) return notFound();

  const body = await request.json().catch(() => ({}));
  let change: { value: number; holdings?: Holding[] };
  if (found.accountType === "investment") {
    const holdings = parseHoldings(body?.holdings);
    if (!holdings) {
      return NextResponse.json({ error: "holdings must be a list of { ticker, quantity, pricePerUnit } with finite numbers" }, { status: 400 });
    }
    change = { value: calculateAccountValue({ type: "investment", holdings }), holdings };
  } else {
    if (!isFiniteNumber(body?.value)) return NextResponse.json({ error: "value must be a finite number" }, { status: 400 });
    change = { value: body.value };
  }

  const updated = await updateHistoryEntry(entryId, change);
  return updated ? NextResponse.json(toHistoryEntryDTO(updated)) : notFound();
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { entryId } = await params;
  if (!isUuid(entryId)) return notFound();

  const result = await deleteHistoryEntry(entryId);
  if (result === "notFound") return notFound();
  if (result === "lastEntry") {
    return NextResponse.json({ error: "Can't delete the only history entry for an account" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
