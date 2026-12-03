import { SignJWT, jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";

const TOKEN_EXPIRY = "8h";
const COOKIE_MAX_AGE = 60 * 60 * 8;
export const SESSION_COOKIE = "token";
const JWT_SECRET_MIN_LENGTH = 32;
const PLACEHOLDER_SECRETS = new Set(["change-this-to-a-long-random-string-min-32-chars"]);

export interface SessionClaims {
  userId: string;
  sv: number;
}

let cachedSecret: Uint8Array | null = null;

export function jwtSecretError(value: string | undefined): string | null {
  if (!value) return "JWT_SECRET is not set";
  if (value.length < JWT_SECRET_MIN_LENGTH) return `JWT_SECRET must be at least ${JWT_SECRET_MIN_LENGTH} characters`;
  if (PLACEHOLDER_SECRETS.has(value)) return "JWT_SECRET still has the example value; set a random secret";
  return null;
}

function secret(): Uint8Array {
  if (cachedSecret) return cachedSecret;
  const error = jwtSecretError(process.env.JWT_SECRET);
  if (error) throw new Error(error);
  cachedSecret = new TextEncoder().encode(process.env.JWT_SECRET);
  return cachedSecret;
}

export async function signToken(claims: SessionClaims): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(TOKEN_EXPIRY)
    .sign(secret());
}

export async function verifyToken(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (typeof payload.userId !== "string") return null;
    return { userId: payload.userId, sv: typeof payload.sv === "number" ? payload.sv : 0 };
  } catch {
    return null;
  }
}

export function isSecureRequest(request: NextRequest): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  return (forwarded ?? request.nextUrl.protocol.replace(":", "")) === "https";
}

export function setSessionCookie(response: NextResponse, token: string, request: NextRequest): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    maxAge: COOKIE_MAX_AGE,
    path: "/",
  });
}

export function clearSessionCookie(response: NextResponse, request: NextRequest): void {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    maxAge: 0,
    path: "/",
  });
}
