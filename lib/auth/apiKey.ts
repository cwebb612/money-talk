import { createHash, randomBytes } from "crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import connect from "../db/postgres";
import { apiKeys } from "../db/schema";

const KEY_PATTERN = /^mt_[0-9a-f]{64}$/;

export function generateApiKey(): string {
  return "mt_" + randomBytes(32).toString("hex");
}

export function keyPrefix(key: string): string {
  return key.slice(0, 11);
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function isWellFormedApiKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

export async function validateApiKey(request: NextRequest): Promise<string | null> {
  const key = request.headers.get("X-API-Key");
  if (!key || !isWellFormedApiKey(key)) return null;

  const db = await connect();
  const [apiKey] = await db
    .update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.keyHash, hashApiKey(key)))
    .returning({ userId: apiKeys.userId });
  return apiKey?.userId ?? null;
}
