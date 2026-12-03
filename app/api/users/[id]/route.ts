import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { forbidden, getSessionUser, unauthorized } from "../../../../lib/auth/currentUser";
import connect from "../../../../lib/db/mongodb";
import User from "../../../../lib/db/models/user";
import ApiKey from "../../../../lib/db/models/apiKey";
import { comparePassword, hashPassword } from "../../../../lib/auth/password";
import { validatePassword, validateUsername } from "../../../../lib/auth/passwordPolicy";
import { setSessionCookie, signToken } from "../../../../lib/auth/session";
import { isUserRole, otherAdminCount, toUserDTO, usernameTaken } from "../../../../lib/db/userQueries";

const LAST_ADMIN_ERROR = "The household needs at least one admin";

function badRequest(error: string, status = 400): NextResponse {
  return NextResponse.json({ error }, { status });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const current = await getSessionUser();
  if (!current) return unauthorized();

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return badRequest("Not found", 404);

  const isSelf = id === current.id;
  const isAdmin = current.role === "admin";
  if (!isSelf && !isAdmin) return forbidden("You can only change your own account");

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Invalid request");

  await connect();
  const user = await User.findById(id);
  if (!user) return badRequest("Not found", 404);

  const unchangedUsername = typeof body.username === "string" && body.username.trim() === user.username;
  if (body.username !== undefined && !unchangedUsername) {
    const usernameError = validateUsername(body.username);
    if (usernameError) return badRequest(usernameError);
    const username = body.username.trim();
    if (await usernameTaken(username, user._id)) return badRequest("Username already taken", 409);
    user.username = username;
  }

  if (body.role !== undefined && body.role !== user.role) {
    if (!isAdmin) return forbidden("Only an admin can change roles");
    if (!isUserRole(body.role)) return badRequest("Invalid role");
    if (user.role === "admin" && (await otherAdminCount(user._id)) === 0) return badRequest(LAST_ADMIN_ERROR);
    user.role = body.role;
    user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  }

  const changingPassword = body.password !== undefined && body.password !== "";
  if (changingPassword) {
    const passwordError = validatePassword(body.password, user.username);
    if (passwordError) return badRequest(passwordError);
    if (isSelf) {
      const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
      if (!currentPassword || !(await comparePassword(currentPassword, user.passwordHash))) {
        return badRequest("Current password is incorrect");
      }
    }
    user.passwordHash = await hashPassword(body.password);
    user.passwordChangedAt = new Date();
    user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  }

  await user.save();

  const response = NextResponse.json(toUserDTO(user));
  if (isSelf && user.sessionVersion !== current.sessionVersion) {
    const token = await signToken({ userId: user._id.toString(), sv: user.sessionVersion });
    setSessionCookie(response, token, request);
  }
  return response;
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const current = await getSessionUser();
  if (!current) return unauthorized();
  if (current.role !== "admin") return forbidden();

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return badRequest("Not found", 404);
  if (id === current.id) return badRequest("Cannot delete your own account");

  await connect();
  const user = await User.findById(id).select("role").lean();
  if (!user) return badRequest("Not found", 404);
  if (user.role === "admin" && (await otherAdminCount(user._id)) === 0) return badRequest(LAST_ADMIN_ERROR);

  await User.deleteOne({ _id: user._id });
  await ApiKey.deleteMany({ userId: user._id });

  return new NextResponse(null, { status: 204 });
}
