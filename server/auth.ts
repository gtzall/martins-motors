import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { deriveKey, hashPassword, signToken, verifyPassword, verifyToken } from "./crypto.js";
import { ConflictError, del, getSecretJSON, putSecretJSON, updateJSON } from "./store.js";

const ADMIN_KEY = "admin/account.json";
const COOKIE = "mm_session";
const SESSION_TTL = 7 * 24 * 60 * 60;

type Admin = { hash: string; sessionVersion: number; createdAt: string };

export const PASSWORD_MIN = 10;

export function getAdmin() {
  return getSecretJSON<Admin>(ADMIN_KEY);
}

export const SETUP_CODE_MIN = 12;

/** What the first access needs. A published site with no code (or a short one) refuses, so a stranger can never be first. */
export function setupState(): "open" | "code" | "closed" {
  const code = process.env.ADMIN_SETUP_CODE?.trim() ?? "";
  if (code.length >= SETUP_CODE_MIN) return "code";
  return process.env.VERCEL || process.env.NODE_ENV === "production" || code ? "closed" : "open";
}

/** Hashing first makes both sides the same length, so the comparison takes the same time for any guess. */
export function setupCodeMatches(given: string) {
  const digest = (s: string) => createHash("sha256").update(s.trim()).digest();
  return timingSafeEqual(digest(given), digest(process.env.ADMIN_SETUP_CODE ?? ""));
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
  await updateJSON<Admin>(ADMIN_KEY, (admin) => (admin ? { ...admin, sessionVersion: admin.sessionVersion + 1 } : undefined), { secret: true });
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

const WINDOW_MS = 15 * 60 * 1000;
/** Tries per window: from one address, and against the account from anywhere. The panel has a single account, with no e-mail. */
export const LIMITS = { ip: 5, account: 50 } as const;
type Tries = { count: number; resetAt: number };

/** An IPv6 visitor owns a whole /64, so the block counts as one address. Only a keyed hash of it is stored. */
function ipKey(ip: string) {
  const block = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  return `limits/${createHmac("sha256", deriveKey("sign")).update(`ip:${block}`).digest("hex").slice(0, 32)}.json`;
}
const ACCOUNT_KEY = "limits/account.json";

/** Counts this try in the store, shared by every function instance, before the password is looked at. A full counter is not written again. */
export async function rateLimit(ip: string, now = Date.now()) {
  let wait = 0;
  for (const [key, max] of [[ipKey(ip), LIMITS.ip], [ACCOUNT_KEY, LIMITS.account]] as const) {
    await updateJSON<Tries>(
      key,
      (stored) => {
        const tries = stored && stored.resetAt > now ? stored : { count: 0, resetAt: now + WINDOW_MS };
        wait = tries.count >= max ? tries.resetAt - now : 0;
        return wait ? undefined : { ...tries, count: tries.count + 1 };
      },
      { ttlDays: 1 },
    );
    if (wait) break;
  }
  return { allowed: wait === 0, retryAfter: Math.ceil(wait / 1000) };
}

/** After a right password this address starts over. The account counter keeps running until its window ends. */
export const resetRateLimit = (ip: string) => del(ipKey(ip));

/**
 * Only the header that Vercel's edge writes itself is trusted: it replaces anything the client sends under that name.
 * Off Vercel no header proves the address, so every caller shares one bucket.
 */
export function clientIp(req: Request, onVercel = Boolean(process.env.VERCEL)) {
  return (onVercel && req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim()) || "shared";
}
