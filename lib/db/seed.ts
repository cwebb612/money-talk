import User, { USERNAME_COLLATION } from "./models/user";
import { hashPassword } from "../auth/password";
import { validatePassword, validateUsername } from "../auth/passwordPolicy";

export async function seedUser(): Promise<void> {
  const username = process.env.APP_USERNAME?.trim();
  const password = process.env.APP_PASSWORD;

  if (!username || !password) return;
  if (await User.exists({ role: "admin" })) return;
  if (await User.exists({ username }).collation(USERNAME_COLLATION)) {
    console.error(`[money-talk] No admin exists, but the user "${username}" already exists. Promote a user to admin in the database.`);
    return;
  }

  const problem = validateUsername(username) ?? validatePassword(password, username);
  if (problem) {
    console.error(`[money-talk] The first user was not created from APP_USERNAME / APP_PASSWORD. ${problem}.`);
    return;
  }

  const passwordHash = await hashPassword(password);
  await User.create({ username, passwordHash, role: "admin", passwordChangedAt: new Date() });
}
