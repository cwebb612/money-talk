import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;
let dummyHash: Promise<string> | null = null;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function comparePassword(
  plain: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function needsRehash(hash: string): boolean {
  return bcrypt.getRounds(hash) < SALT_ROUNDS;
}

export async function burnPasswordCompare(plain: string): Promise<void> {
  dummyHash ??= bcrypt.hash("money-talk-timing-guard", SALT_ROUNDS);
  await bcrypt.compare(plain, await dummyHash);
}
