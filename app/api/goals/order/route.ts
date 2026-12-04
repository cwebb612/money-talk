import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { getSessionUserId } from "../../../../lib/auth/currentUser";
import connect from "../../../../lib/db/mongodb";
import Goal from "../../../../lib/db/models/goal";

export async function PUT(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const ids: unknown = body.ids;
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string" && Types.ObjectId.isValid(id))) {
    return NextResponse.json({ error: "ids must be a list of goal IDs" }, { status: 400 });
  }

  await connect();
  await Goal.bulkWrite(
    ids.map((id, priority) => ({ updateOne: { filter: { _id: new Types.ObjectId(id) }, update: { priority } } }))
  );

  return NextResponse.json({ ok: true });
}
