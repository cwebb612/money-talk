import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import connect from "../db/mongodb";
import User, { UserRole } from "../db/models/user";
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
  if (!claims || !Types.ObjectId.isValid(claims.userId)) return null;

  await connect();
  const user = await User.findById(claims.userId).select("username role sessionVersion").lean();
  if (!user || (user.sessionVersion ?? 0) !== claims.sv) return null;

  return {
    id: user._id.toString(),
    username: user.username,
    role: user.role ?? "member",
    sessionVersion: user.sessionVersion ?? 0,
  };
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
