import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import connect from "../db/postgres";
import { users } from "../db/schema";
import { isUuid } from "../utils/ids";
import { UserRole } from "./roles";
import { SESSION_COOKIE, verifyToken } from "./session";

export interface SessionUser {
  id: string;
  username: string;
  role: UserRole;
  sessionVersion: number;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const claims = await verifyToken(token);
  if (!claims || !isUuid(claims.userId)) return null;

  const db = await connect();
  const [user] = await db
    .select({ id: users.id, username: users.username, role: users.role, sessionVersion: users.sessionVersion })
    .from(users)
    .where(eq(users.id, claims.userId))
    .limit(1);
  if (!user || user.sessionVersion !== claims.sv) return null;

  return user;
}

export async function requirePageUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function getSessionUserId(): Promise<string | null> {
  return (await getSessionUser())?.id ?? null;
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbidden(message = "Only an admin can do this"): NextResponse {
  return NextResponse.json({ error: message }, { status: 403 });
}
