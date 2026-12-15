import { NextRequest, NextResponse } from "next/server";
import { validateApiKey } from "../../../../lib/auth/apiKey";
import { listAccounts } from "../../../../lib/db/accountQueries";

export async function GET(request: NextRequest) {
  const userId = await validateApiKey(request);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accounts = await listAccounts();
  return NextResponse.json(
    accounts.map((a) => ({
      id: a._id,
      name: a.name,
      type: a.type,
      currentValue: a.currentValue,
      ...(a.balance != null ? { balance: a.balance } : {}),
      ...(a.holdings.length ? { holdings: a.holdings } : {}),
      lastUpdated: a.lastUpdated,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    }))
  );
}
