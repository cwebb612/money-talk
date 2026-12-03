import { NextRequest, NextResponse } from "next/server";
import { forbidden, getSessionUser, unauthorized } from "../../../lib/auth/currentUser";
import connect from "../../../lib/db/mongodb";
import User from "../../../lib/db/models/user";
import { hashPassword } from "../../../lib/auth/password";
import { validatePassword, validateUsername } from "../../../lib/auth/passwordPolicy";
import { isUserRole, toUserDTO, usernameTaken } from "../../../lib/db/userQueries";

export async function GET() {
  const current = await getSessionUser();
  if (!current) return unauthorized();

  const users = await User.find().sort({ createdAt: 1 }).lean();

  return NextResponse.json({
    currentUserId: current.id,
    currentUserRole: current.role,
    users: users.map(toUserDTO),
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

  await connect();
  if (await usernameTaken(username)) {
    return NextResponse.json({ error: "Username already taken" }, { status: 409 });
  }

  const passwordHash = await hashPassword(body.password);
  const user = await User.create({ username, passwordHash, role, passwordChangedAt: new Date() });

  return NextResponse.json(toUserDTO(user), { status: 201 });
}
