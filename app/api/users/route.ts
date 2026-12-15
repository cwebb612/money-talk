import { NextRequest, NextResponse } from "next/server";
import { forbidden, getSessionUser, unauthorized } from "../../../lib/auth/currentUser";
import connect from "../../../lib/db/postgres";
import { users } from "../../../lib/db/schema";
import { hashPassword } from "../../../lib/auth/password";
import { validatePassword, validateUsername } from "../../../lib/auth/passwordPolicy";
import {
  USERNAME_TAKEN,
  isUserRole,
  isUsernameConflict,
  listUsers,
  toUserDTO,
  usernameTaken,
} from "../../../lib/db/userQueries";

export async function GET() {
  const current = await getSessionUser();
  if (!current) return unauthorized();

  return NextResponse.json({
    currentUserId: current.id,
    currentUserRole: current.role,
    users: (await listUsers()).map(toUserDTO),
  });
}

export async function POST(request: NextRequest) {
  const current = await getSessionUser();
  if (!current) return unauthorized();
  if (current.role !== "admin") return forbidden();

  const body = await request.json().catch(() => null);
  const usernameError = validateUsername(body?.username);
  if (usernameError) return NextResponse.json({ error: usernameError }, { status: 400 });

  const username = (body.username as string).trim();
  const passwordError = validatePassword(body.password, username);
  if (passwordError) return NextResponse.json({ error: passwordError }, { status: 400 });

  const role = body.role ?? "member";
  if (!isUserRole(role)) return NextResponse.json({ error: "Invalid role" }, { status: 400 });

  if (await usernameTaken(username)) return NextResponse.json({ error: USERNAME_TAKEN }, { status: 409 });

  const passwordHash = await hashPassword(body.password);
  const db = await connect();
  try {
    const [user] = await db.insert(users).values({ username, passwordHash, role, passwordChangedAt: new Date() }).returning();
    return NextResponse.json(toUserDTO(user), { status: 201 });
  } catch (error) {
    if (isUsernameConflict(error)) return NextResponse.json({ error: USERNAME_TAKEN }, { status: 409 });
    throw error;
  }
}
