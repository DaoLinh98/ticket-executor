// Pure auth helpers — no database, no framework — so they can be unit-tested.
//
// Passwords are hashed with scrypt from node:crypto (no extra dependency); the
// stored form is `scrypt$<salt hex>$<hash hex>`. Session and email tokens are
// random and only their SHA-256 is stored.

import { randomBytes, scrypt, createHash, timingSafeEqual } from "node:crypto";

const KEY_LEN = 64;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEY_LEN, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, keyHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = await derive(password, Buffer.from(saltHex, "hex"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// A real hash to verify against when the account does not exist, so a missing
// user costs the same time as a wrong password.
export const DUMMY_HASH = `scrypt$${"00".repeat(16)}$${"00".repeat(KEY_LEN)}`;

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

// Returns the first problem with a registration, or null when it is acceptable.
export function validateRegistration(input: { email: string; username: string; password: string }): string | null {
  const email = normalizeEmail(input.email);
  if (email.length > 254 || !EMAIL_RE.test(email)) return "Enter a valid email address";
  if (!USERNAME_RE.test(normalizeUsername(input.username))) {
    return "Username must be 3–32 characters: letters, digits, dot, dash or underscore";
  }
  if (input.password.length < 8) return "Password must be at least 8 characters";
  if (input.password.length > 128) return "Password must be at most 128 characters";
  return null;
}

// ADMIN_EMAIL may hold several comma-separated addresses.
export function adminEmails(raw = process.env.ADMIN_EMAIL ?? ""): string[] {
  return raw.split(",").map(normalizeEmail).filter(Boolean);
}

export function isAdminEmail(email: string, raw?: string): boolean {
  return adminEmails(raw).includes(normalizeEmail(email));
}

// Fixed-window limiter, in memory: enough to blunt password guessing against one
// process. Returns true while `key` is still under `limit` hits in `windowMs`.
const hits = new Map<string, number[]>();
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}
