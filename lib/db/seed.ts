import { eq, sql } from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import { users } from "./schema";
import { hashPassword } from "../auth/password";
import { validatePassword, validateUsername } from "../auth/passwordPolicy";

export async function seedUser(db: NodePgDatabase<typeof schema>): Promise<void> {
  const username = process.env.APP_USERNAME?.trim();
  const password = process.env.APP_PASSWORD;

  if (!username || !password) return;
  if ((await db.$count(users, eq(users.role, "admin"))) > 0) return;
  if ((await db.$count(users, eq(sql`lower(${users.username})`, username.toLowerCase()))) > 0) {
    console.error(`[money-talk] No admin exists, but the user "${username}" already exists. Promote a user to admin in the database.`);
    return;
  }

  const problem = validateUsername(username) ?? validatePassword(password, username);
  if (problem) {
    console.error(`[money-talk] The first user was not created from APP_USERNAME / APP_PASSWORD. ${problem}.`);
    return;
  }

  const passwordHash = await hashPassword(password);
  await db.insert(users).values({ username, passwordHash, role: "admin", passwordChangedAt: new Date() }).onConflictDoNothing();
}
