import { Types } from "mongoose";
import User, { IUser, USERNAME_COLLATION, USER_ROLES, UserRole } from "./models/user";

export interface UserDTO {
  _id: string;
  username: string;
  role: UserRole;
  createdAt: Date;
  lastLoginAt: Date | null;
}

export function toUserDTO(user: Pick<IUser, "_id" | "username" | "role" | "createdAt" | "lastLoginAt">): UserDTO {
  return {
    _id: String(user._id),
    username: user.username,
    role: user.role ?? "member",
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export async function usernameTaken(username: string, exceptId?: Types.ObjectId): Promise<boolean> {
  const filter = exceptId ? { username, _id: { $ne: exceptId } } : { username };
  return (await User.findOne(filter).collation(USERNAME_COLLATION).select("_id").lean()) !== null;
}

export async function otherAdminCount(exceptId: Types.ObjectId): Promise<number> {
  return User.countDocuments({ role: "admin", _id: { $ne: exceptId } });
}

let userChangeQueue: Promise<unknown> = Promise.resolve();

export function serializeUserChange<T>(change: () => Promise<T>): Promise<T> {
  const result = userChangeQueue.then(change);
  userChangeQueue = result.catch(() => undefined);
  return result;
}
