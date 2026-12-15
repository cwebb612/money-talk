/**
 * @swagger
 * /api/keys:
 *   get:
 *     summary: List API keys
 *     description: Lists all API keys for the authenticated user. Requires a browser session.
 *     tags: [Key Management]
 *     responses:
 *       200:
 *         description: Array of API keys
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/ApiKey'
 *       401:
 *         description: Not logged in
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *   post:
 *     summary: Create API key
 *     description: Creates a new API key. The full key is returned **once only** — store it immediately.
 *     tags: [Key Management]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Home automation
 *                 description: A label to identify the key
 *     responses:
 *       201:
 *         description: Key created. The `key` field is returned once only.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiKeyCreated'
 *       400:
 *         description: Missing name
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Not logged in
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getSessionUserId } from "../../../lib/auth/currentUser";
import connect from "../../../lib/db/postgres";
import { apiKeys } from "../../../lib/db/schema";
import { generateApiKey, hashApiKey, keyPrefix } from "../../../lib/auth/apiKey";

const keyFields = {
  _id: apiKeys.id,
  name: apiKeys.name,
  prefix: apiKeys.prefix,
  createdAt: apiKeys.createdAt,
  lastUsedAt: apiKeys.lastUsedAt,
};

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await connect();
  const keys = await db.select(keyFields).from(apiKeys).where(eq(apiKeys.userId, userId)).orderBy(desc(apiKeys.createdAt));
  return NextResponse.json(keys);
}

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 100) {
    return NextResponse.json({ error: "name is required (at most 100 characters)" }, { status: 400 });
  }

  const db = await connect();
  const rawKey = generateApiKey();
  const [apiKey] = await db
    .insert(apiKeys)
    .values({ userId, name, keyHash: hashApiKey(rawKey), prefix: keyPrefix(rawKey) })
    .returning(keyFields);

  return NextResponse.json({ ...apiKey, key: rawKey }, { status: 201 });
}
