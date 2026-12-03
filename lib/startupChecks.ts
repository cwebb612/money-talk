import { jwtSecretError } from "./auth/session";

export function checkStartupConfig(): void {
  const error = jwtSecretError(process.env.JWT_SECRET);
  if (error) {
    console.error(`[money-talk] ${error}. Generate one with: openssl rand -base64 48`);
    process.exit(1);
  }
}
