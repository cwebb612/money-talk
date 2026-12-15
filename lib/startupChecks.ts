import { jwtSecretError } from "./auth/session";

export function checkStartupConfig(): void {
  const error = jwtSecretError(process.env.JWT_SECRET);
  if (error) {
    console.error(`[money-talk] ${error}. Generate one with: openssl rand -base64 48`);
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error("[money-talk] DATABASE_URL is not set. This version uses PostgreSQL only: set DATABASE_URL=postgres://USER:PASSWORD@HOST:5432/DB.");
    process.exit(1);
  }
}
