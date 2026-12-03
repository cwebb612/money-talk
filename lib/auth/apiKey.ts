import { createHash, randomBytes } from "crypto";
import { NextRequest } from "next/server";
import connect from "../db/mongodb";
import ApiKey from "../db/models/apiKey";
import User from "../db/models/user";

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

  await connect();
  const apiKey = await ApiKey.findOneAndUpdate(
    { keyHash: hashApiKey(key) },
    { lastUsedAt: new Date() }
  ).lean();
  if (!apiKey) return null;

  const owner = await User.exists({ _id: apiKey.userId });
  return owner ? apiKey.userId.toString() : null;
}
