export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_BYTES = 72;
export const PASSWORD_MIN_CLASSES = 3;

const COMMON_PASSWORDS = new Set([
  "password",
  "passw0rd",
  "password1",
  "password123",
  "123456789012",
  "qwertyuiop",
  "qwerty123456",
  "iloveyou",
  "letmein",
  "welcome",
  "changeme",
  "admin",
  "administrator",
  "moneytalk",
  "money-talk",
  "football",
  "baseball",
  "sunshine",
  "princess",
  "trustno1",
  "dragon",
  "monkey",
  "superman",
  "abc123",
]);

const SEQUENCES = ["abcdefghijklmnopqrstuvwxyz", "0123456789", "qwertyuiopasdfghjklzxcvbnm"];

export interface PasswordCheck {
  label: string;
  met: boolean;
}

function characterClasses(password: string): number {
  return [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function isCommon(password: string): boolean {
  const lower = password.toLowerCase();
  const stripped = lower.replace(/[^a-z0-9]/g, "").replace(/\d+$/, "");
  return COMMON_PASSWORDS.has(lower) || COMMON_PASSWORDS.has(stripped);
}

function isPatterned(password: string): boolean {
  const lower = password.toLowerCase();
  if (new Set(lower).size <= 3) return true;
  return SEQUENCES.some((seq) => seq.includes(lower) || [...seq].reverse().join("").includes(lower));
}

function containsUsername(password: string, username: string): boolean {
  const name = username.trim().toLowerCase();
  return name.length >= 3 && password.toLowerCase().includes(name);
}

export function passwordChecks(password: string, username = ""): PasswordCheck[] {
  return [
    { label: `At least ${PASSWORD_MIN_LENGTH} characters`, met: password.length >= PASSWORD_MIN_LENGTH },
    {
      label: `${PASSWORD_MIN_CLASSES} of: lowercase, uppercase, number, symbol`,
      met: characterClasses(password) >= PASSWORD_MIN_CLASSES,
    },
    {
      label: "Not a common or patterned password",
      met: password.length > 0 && !isCommon(password) && !isPatterned(password),
    },
    { label: "Does not contain the username", met: password.length > 0 && !containsUsername(password, username) },
  ];
}

export function validatePassword(password: unknown, username = ""): string | null {
  if (typeof password !== "string" || password.length === 0) return "Password is required";
  if (byteLength(password) > PASSWORD_MAX_BYTES) return `Password must be at most ${PASSWORD_MAX_BYTES} bytes`;
  const failed = passwordChecks(password, username).find((check) => !check.met);
  return failed ? `Password does not meet the requirement: ${failed.label.toLowerCase()}` : null;
}

export const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,32}$/;

export function validateUsername(username: unknown): string | null {
  if (typeof username !== "string" || !USERNAME_PATTERN.test(username.trim())) {
    return "Username must be 3 to 32 characters: letters, numbers, dot, dash or underscore";
  }
  return null;
}
