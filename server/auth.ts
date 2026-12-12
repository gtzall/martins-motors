import { hashPassword, signToken, verifyPassword, verifyToken } from "./crypto.js";
import { ConflictError, getSecretJSON, putSecretJSON } from "./store.js";

const ADMIN_KEY = "admin/account.json";
const COOKIE = "mm_session";
const SESSION_TTL = 7 * 24 * 60 * 60;

type Admin = { hash: string; sessionVersion: number; createdAt: string };

export const PASSWORD_MIN = 10;

export function getAdmin() {
  return getSecretJSON<Admin>(ADMIN_KEY);
}

/** Creates the single admin. Fails with ConflictError once an admin exists, so setup closes forever. */
export async function createAdmin(password: string) {
  if (await getAdmin()) throw new ConflictError(ADMIN_KEY);
  const admin: Admin = { hash: await hashPassword(password), sessionVersion: 1, createdAt: new Date().toISOString() };
  await putSecretJSON(ADMIN_KEY, admin, { overwrite: false });
  return admin;
}

export async function checkPassword(password: string) {
  const admin = await getAdmin();
  return admin && (await verifyPassword(password, admin.hash)) ? admin : null;
}

/** Logout invalidates every open session by bumping the version baked into tokens. */
export async function revokeSessions() {
  const admin = await getAdmin();
  if (admin) await putSecretJSON(ADMIN_KEY, { ...admin, sessionVersion: admin.sessionVersion + 1 });
}

export function sessionCookie(admin: Admin) {
  const token = signToken({ sub: "admin", sv: admin.sessionVersion }, SESSION_TTL);
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL}`;
}

export const clearCookie = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

function readCookie(req: Request, name: string) {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

export async function isAdmin(req: Request): Promise<boolean> {
  const token = readCookie(req, COOKIE);
  if (!token) return false;
  const payload = verifyToken<{ sub: string; sv: number }>(token);
  if (!payload || payload.sub !== "admin") return false;
  const admin = await getAdmin();
  return Boolean(admin && admin.sessionVersion === payload.sv);
}

/** Blocks cross-site writes: browsers always send Origin on POST/PATCH/DELETE. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

/** In-memory login throttle per client IP (per function instance). */
export function rateLimit(ip: string, now = Date.now()) {
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }
  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  return { allowed: true, retryAfter: 0 };
}

export function resetRateLimit(ip: string) {
  attempts.delete(ip);
}

/**
 * Only the header that Vercel's edge writes itself is trusted: it replaces anything the client sends under that name.
 * Off Vercel no header proves the address, so every caller shares one bucket.
 */
export function clientIp(req: Request, onVercel = Boolean(process.env.VERCEL)) {
  return (onVercel && req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim()) || "shared";
}
