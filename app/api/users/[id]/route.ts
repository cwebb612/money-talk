import { NextRequest, NextResponse } from "next/server";
import { forbidden, getSessionUser, unauthorized } from "../../../../lib/auth/currentUser";
import { eq } from "drizzle-orm";
import connect from "../../../../lib/db/postgres";
import { users } from "../../../../lib/db/schema";
import { isUuid } from "../../../../lib/utils/ids";
import { comparePassword, hashPassword } from "../../../../lib/auth/password";
import { validatePassword, validateUsername } from "../../../../lib/auth/passwordPolicy";
import { setSessionCookie, signToken } from "../../../../lib/auth/session";
import { usernameKey } from "../../../../lib/auth/rateLimit";
import { passwordAttempts } from "../../../../lib/auth/passwordAttempts";
import {
  USERNAME_TAKEN,
  UserRow,
  findUserById,
  isUserRole,
  isUsernameConflict,
  otherAdminCount,
  toUserDTO,
  usernameTaken,
} from "../../../../lib/db/userQueries";
import { serializeUserChange } from "../../../../lib/utils/serializeUserChange";

const LAST_ADMIN_ERROR = "The household needs at least one admin";

type RouteContext = { params: Promise<{ id: string }> };

function errorResponse(error: string, status = 400): NextResponse {
  return NextResponse.json({ error }, { status });
}

function notFound(): NextResponse {
  return errorResponse("Not found", 404);
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return errorResponse("Invalid request");

  return serializeUserChange(() => updateUser(request, id, body));
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  return serializeUserChange(() => deleteUser(id));
}

async function updateUser(request: NextRequest, id: string, body: Record<string, unknown>): Promise<NextResponse> {
  const current = await getSessionUser();
  if (!current) return unauthorized();

  const isSelf = id === current.id;
  const isAdmin = current.role === "admin";
  if (!isSelf && !isAdmin) return forbidden("You can only change your own account");

  const user = await findUserById(id);
  if (!user) return notFound();

  const changes: Partial<UserRow> = {};
  let endSessions = false;

  const newUsername = typeof body.username === "string" ? body.username.trim() : body.username;
  if (newUsername !== undefined && newUsername !== user.username) {
    const usernameError = validateUsername(newUsername);
    if (usernameError) return errorResponse(usernameError);
    if (await usernameTaken(newUsername as string, user.id)) return errorResponse(USERNAME_TAKEN, 409);
    changes.username = newUsername as string;
  }

  if (body.role !== undefined && body.role !== user.role) {
    if (!isAdmin) return forbidden("Only an admin can change roles");
    if (!isUserRole(body.role)) return errorResponse("Invalid role");
    if (user.role === "admin" && (await otherAdminCount(user.id)) === 0) return errorResponse(LAST_ADMIN_ERROR);
    changes.role = body.role;
    endSessions = true;
  }

  if (body.password !== undefined && body.password !== "") {
    const passwordError = validatePassword(body.password, changes.username ?? user.username);
    if (passwordError) return errorResponse(passwordError);
    if (isSelf) {
      const passwordCheck = await checkCurrentPassword(body.currentPassword, user.username, user.passwordHash);
      if (passwordCheck) return passwordCheck;
    }
    changes.passwordHash = await hashPassword(body.password as string);
    changes.passwordChangedAt = new Date();
    endSessions = true;
  }

  const updated = await saveUser(user, changes, endSessions);
  if (!updated) return errorResponse(USERNAME_TAKEN, 409);

  const response = NextResponse.json(toUserDTO(updated));
  if (isSelf && updated.sessionVersion !== current.sessionVersion) {
    setSessionCookie(response, await signToken({ userId: id, sv: updated.sessionVersion }), request);
  }
  return response;
}

async function saveUser(user: UserRow, changes: Partial<UserRow>, endSessions: boolean): Promise<UserRow | null> {
  if (Object.keys(changes).length === 0) return user;

  const db = await connect();
  const sessionVersion = endSessions ? user.sessionVersion + 1 : user.sessionVersion;
  try {
    const [updated] = await db.update(users).set({ ...changes, sessionVersion }).where(eq(users.id, user.id)).returning();
    return updated;
  } catch (error) {
    if (isUsernameConflict(error)) return null;
    throw error;
  }
}

async function deleteUser(id: string): Promise<NextResponse> {
  const current = await getSessionUser();
  if (!current) return unauthorized();
  if (current.role !== "admin") return forbidden();
  if (id === current.id) return errorResponse("Cannot delete your own account");

  const user = await findUserById(id);
  if (!user) return notFound();
  if (user.role === "admin" && (await otherAdminCount(user.id)) === 0) return errorResponse(LAST_ADMIN_ERROR);

  const db = await connect();
  await db.delete(users).where(eq(users.id, user.id));

  return new NextResponse(null, { status: 204 });
}

async function checkCurrentPassword(
  currentPassword: unknown,
  username: string,
  passwordHash: string
): Promise<NextResponse | null> {
  const attempts = passwordAttempts();
  const key = usernameKey(username);
  const retryAfter = attempts.retryAfter(key);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: "Too many wrong passwords. Try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  attempts.recordAttempt(key);
  const matches =
    typeof currentPassword === "string" && currentPassword !== "" && (await comparePassword(currentPassword, passwordHash));
  if (!matches) return errorResponse("Current password is incorrect");

  attempts.undoAttempt(key);
  return null;
}
