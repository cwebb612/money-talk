import mongoose, { Schema, Document, Model } from "mongoose";

export const USER_ROLES = ["admin", "member"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface IUser extends Document {
  username: string;
  passwordHash: string;
  role: UserRole;
  sessionVersion: number;
  passwordChangedAt: Date | null;
  createdAt: Date;
  lastLoginAt: Date | null;
}

const userSchema = new Schema<IUser>(
  {
    username: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, default: "member" },
    sessionVersion: { type: Number, default: 0 },
    passwordChangedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const USERNAME_COLLATION = { locale: "en", strength: 2 };

const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", userSchema);

export default User;
