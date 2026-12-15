import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import connect from "../../../../lib/db/postgres";
import { users } from "../../../../lib/db/schema";
import { findUserByUsername } from "../../../../lib/db/userQueries";
import { burnPasswordCompare, comparePassword, hashPassword, needsRehash } from "../../../../lib/auth/password";
import { signToken, setSessionCookie } from "../../../../lib/auth/session";
import { clientIp, createRateLimiter, usernameKey } from "../../../../lib/auth/rateLimit";
import { passwordAttempts } from "../../../../lib/auth/passwordAttempts";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_USERNAME_LENGTH = 64;
const MAX_PASSWORD_LENGTH = 256;
const perIp = createRateLimiter(30, WINDOW_MS);

function invalid(): NextResponse {
  return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
}

function tooMany(retryAfter: number): NextResponse {
  return NextResponse.json(
    { error: "Too many failed sign-in attempts. Try again later." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

async function checkPassword(user: { passwordHash: string } | null, password: string): Promise<boolean> {
  if (user) return comparePassword(password, user.passwordHash);
  await burnPasswordCompare(password);
  return false;
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!username || !password || username.length > MAX_USERNAME_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return invalid();
  }

  const ipKey = clientIp(request.headers);
  const userKey = usernameKey(username);
  const perUsername = passwordAttempts();
  const retryAfter = Math.max(ipKey ? perIp.retryAfter(ipKey) : 0, perUsername.retryAfter(userKey));
  if (retryAfter > 0) return tooMany(retryAfter);

  if (ipKey) perIp.recordAttempt(ipKey);
  perUsername.recordAttempt(userKey);

  const user = await findUserByUsername(username);
  const valid = await checkPassword(user, password);
  if (!user || !valid) return invalid();

  if (ipKey) perIp.undoAttempt(ipKey);
  perUsername.reset(userKey);
  const update: { lastLoginAt: Date; passwordHash?: string } = { lastLoginAt: new Date() };
  if (needsRehash(user.passwordHash)) update.passwordHash = await hashPassword(password);
  const db = await connect();
  await db.update(users).set(update).where(eq(users.id, user.id));

  const token = await signToken({ userId: user.id, sv: user.sessionVersion });
  const response = NextResponse.json({ ok: true });
  setSessionCookie(response, token, request);
  return response;
}
