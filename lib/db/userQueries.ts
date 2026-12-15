import { and, asc, eq, ne, sql } from "drizzle-orm";
import { USER_ROLES, UserRole } from "../auth/roles";
import connect from "./postgres";
import { users } from "./schema";
import { isUniqueViolation } from "./errors";

export const USERNAME_TAKEN = "Username already taken";

export type UserRow = typeof users.$inferSelect;

export interface UserDTO {
  _id: string;
  username: string;
  role: UserRole;
  createdAt: Date;
  lastLoginAt: Date | null;
}

export function toUserDTO(user: Pick<UserRow, "id" | "username" | "role" | "createdAt" | "lastLoginAt">): UserDTO {
  return {
    _id: user.id,
    username: user.username,
    role: user.role,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export function isUsernameConflict(error: unknown): boolean {
  return isUniqueViolation(error, "users_username_lower_key");
}

function usernameIs(username: string) {
  return eq(sql`lower(${users.username})`, username.toLowerCase());
}

export async function listUsers(): Promise<UserRow[]> {
  const db = await connect();
  return db.select().from(users).orderBy(asc(users.createdAt));
}

export async function findUserById(id: string): Promise<UserRow | null> {
  const db = await connect();
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user ?? null;
}

export async function findUserByUsername(username: string): Promise<UserRow | null> {
  const db = await connect();
  const [user] = await db.select().from(users).where(usernameIs(username)).limit(1);
  return user ?? null;
}

export async function usernameTaken(username: string, exceptId?: string): Promise<boolean> {
  const db = await connect();
  const where = exceptId ? and(usernameIs(username), ne(users.id, exceptId)) : usernameIs(username);
  return (await db.$count(users, where)) > 0;
}

export async function otherAdminCount(exceptId: string): Promise<number> {
  const db = await connect();
  return db.$count(users, and(eq(users.role, "admin"), ne(users.id, exceptId)));
}
