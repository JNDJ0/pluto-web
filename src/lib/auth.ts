import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db, inTransaction } from "./db";
import { UserError } from "./repo";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "pluto_session";
const SESSION_DAYS = 30;

export type User = { id: number; name: string; email: string };

/** Thrown when a request has no valid session; API routes answer it with HTTP 401. */
export class AuthError extends Error {}

// ---------- passwords ----------

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string) {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

// ---------- sessions ----------

// Only a hash of the token is stored, so a leaked database can't be used to log in.
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

async function startSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  db().prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(tokenHash(token), userId, expires.toISOString());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = db().prepare(`
    SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).get(tokenHash(token), new Date().toISOString()) as User | undefined;
  return row ?? null;
}

/** The signed-in user's id, or an AuthError. */
export async function requireUserId(): Promise<number> {
  const user = await currentUser();
  if (!user) throw new AuthError();
  return user.id;
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash(token));
  jar.delete(SESSION_COOKIE);
}

// ---------- sign up / sign in ----------

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function field(v: unknown) {
  return typeof v === "string" ? v.trim() : "";
}

/** Data created before accounts existed belongs to nobody; the first person to sign up takes it. */
function claimOrphanData(userId: number) {
  const d = db();
  for (const table of ["accounts", "pluggy_items", "divisions", "division_categories", "goals", "rules"]) {
    d.prepare(`UPDATE ${table} SET user_id = ? WHERE user_id IS NULL`).run(userId);
  }
}

export async function signUp(input: Record<string, unknown>): Promise<User> {
  const name = field(input.name).slice(0, 60);
  const email = field(input.email).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";
  if (!name) throw new UserError("Diga como podemos te chamar.", "Tell us what to call you.");
  if (!EMAIL.test(email)) throw new UserError("Informe um e-mail válido.", "Enter a valid email address.");
  if (password.length < 8) throw new UserError("A senha precisa ter pelo menos 8 caracteres.", "Your password must be at least 8 characters.");

  const hash = await hashPassword(password);
  const user = inTransaction(() => {
    const d = db();
    if (d.prepare("SELECT 1 FROM users WHERE email = ?").get(email))
      throw new UserError("Já existe uma conta com este e-mail. Entre com ela.", "An account with this email already exists. Sign in instead.");
    const first = !(d.prepare("SELECT 1 FROM users LIMIT 1").get());
    const r = d.prepare("INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)").run(email, name, hash);
    const id = Number(r.lastInsertRowid);
    if (first) claimOrphanData(id);
    return { id, name, email };
  });
  await startSession(user.id);
  return user;
}

export async function signIn(input: Record<string, unknown>): Promise<User> {
  const email = field(input.email).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";
  const row = db().prepare("SELECT id, name, email, password_hash FROM users WHERE email = ?").get(email) as
    | (User & { password_hash: string }) | undefined;
  // Same message either way, so the form doesn't reveal which emails have accounts.
  if (!row || !(await verifyPassword(password, row.password_hash)))
    throw new UserError("E-mail ou senha incorretos.", "Wrong email or password.");
  await startSession(row.id);
  return { id: row.id, name: row.name, email: row.email };
}
