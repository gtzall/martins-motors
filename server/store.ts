import { del as blobDel, get as blobGet, list as blobList, put as blobPut, BlobError, BlobPreconditionFailedError } from "@vercel/blob";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { decryptJSON, encryptJSON, type Sealed } from "./crypto.js";

// Small key/value store on a private Vercel Blob store, with a .data/ folder fallback for local dev and tests.

const blobEnabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const dataDir = () => resolve(process.env.MM_DATA_DIR || ".data");

export class ConflictError extends Error {}

function assertKey(key: string) {
  if (!/^[a-z0-9][a-z0-9/_.-]{0,200}$/.test(key) || key.includes("..")) throw new Error(`invalid key: ${key}`);
}

function localPath(key: string) {
  assertKey(key);
  const root = dataDir();
  const path = resolve(root, key);
  if (!path.startsWith(root + sep)) throw new Error("invalid key");
  return path;
}

export async function getBytes(key: string): Promise<{ body: ReadableStream<Uint8Array> | Buffer; contentType: string; etag?: string } | null> {
  assertKey(key);
  if (blobEnabled()) {
    const res = await blobGet(key, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return null;
    return { body: res.stream, contentType: res.blob.contentType, etag: res.blob.etag.replace(/^W\//, "") };
  }
  try {
    const body = await readFile(localPath(key));
    const meta = await readFile(localPath(key) + ".type", "utf8").catch(() => "application/octet-stream");
    return { body, contentType: meta };
  } catch {
    return null;
  }
}

type PutOptions = { overwrite?: boolean; /** Only write over this exact version. */ ifMatch?: string; ttlDays?: number };

export async function putBytes(key: string, body: Buffer | string, contentType: string, opts: PutOptions = {}) {
  const overwrite = opts.overwrite ?? true;
  assertKey(key);
  if (blobEnabled()) {
    try {
      await blobPut(key, body, { access: "private", addRandomSuffix: false, allowOverwrite: overwrite, contentType, cacheControlMaxAge: 60, ifMatch: opts.ifMatch, ttlDays: opts.ttlDays });
    } catch (err) {
      if (err instanceof BlobPreconditionFailedError) throw new ConflictError(key);
      if (!overwrite && err instanceof BlobError && /exist/i.test(err.message)) throw new ConflictError(key);
      throw err;
    }
    return;
  }
  const path = localPath(key);
  await mkdir(dirname(path), { recursive: true });
  try {
    await writeFile(path, body, { flag: overwrite ? "w" : "wx" });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EEXIST") throw new ConflictError(key);
    throw err;
  }
  await writeFile(path + ".type", contentType);
}

async function streamToText(body: ReadableStream<Uint8Array> | Buffer) {
  return Buffer.isBuffer(body) ? body.toString("utf8") : new Response(body).text();
}

export async function getJSON<T>(key: string): Promise<T | null> {
  const res = await getBytes(key);
  return res ? (JSON.parse(await streamToText(res.body)) as T) : null;
}

export async function putJSON(key: string, value: unknown, opts?: PutOptions) {
  await putBytes(key, JSON.stringify(value), "application/json", opts);
}

/** Encrypted at rest (AES-256-GCM): for admin accounts and anything sensitive. */
export async function getSecretJSON<T>(key: string): Promise<T | null> {
  const sealed = await getJSON<Sealed>(key);
  return sealed ? decryptJSON<T>(sealed) : null;
}

export async function putSecretJSON(key: string, value: unknown, opts?: PutOptions) {
  await putJSON(key, encryptJSON(value), opts);
}

const TRIES = 6;
const queues = new Map<string, Promise<unknown>>();

/**
 * Reads a record, changes it and writes it back without losing what another request wrote in between:
 * on Blob the write names the version it read and starts over when that version is gone; locally writers wait in line.
 * `change` may run more than once. Returning undefined leaves the record as it is.
 */
export async function updateJSON<T>(key: string, change: (current: T | null) => T | undefined, opts: { secret?: boolean; ttlDays?: number } = {}): Promise<void> {
  const run = async (last: boolean) => {
    const res = await getBytes(key);
    const stored = res && JSON.parse(await streamToText(res.body));
    const next = change(stored && (opts.secret ? decryptJSON<T>(stored as Sealed) : (stored as T)));
    if (next === undefined) return;
    // The last try writes whatever happens: a busy record must not stop the shop from saving.
    const guard = last ? {} : res ? { ifMatch: res.etag || undefined } : { overwrite: false };
    await putJSON(key, opts.secret ? encryptJSON(next) : next, { ttlDays: opts.ttlDays, ...guard });
  };
  if (!blobEnabled()) {
    const turn = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(() => run(true));
    queues.set(key, turn);
    return turn.finally(() => queues.get(key) === turn && queues.delete(key));
  }
  for (let i = 1; ; i++) {
    try {
      return await run(i === TRIES);
    } catch (err) {
      if (!(err instanceof ConflictError) || i === TRIES) throw err;
      await new Promise((done) => setTimeout(done, Math.random() * 60 * i));
    }
  }
}

export async function list(prefix: string): Promise<string[]> {
  if (blobEnabled()) {
    const keys: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await blobList({ prefix, cursor, limit: 1000 });
      keys.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return keys;
  }
  const walk = async (dir: string): Promise<string[]> => {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    const out: string[] = [];
    for (const e of entries) {
      const full = join(dir, e.name);
      if (e.isDirectory()) out.push(...(await walk(full)));
      else if (!e.name.endsWith(".type")) out.push(full.slice(dataDir().length + 1).split(sep).join("/"));
    }
    return out;
  };
  return (await walk(dataDir())).filter((k) => k.startsWith(prefix));
}

export async function del(key: string) {
  assertKey(key);
  if (blobEnabled()) return blobDel(key);
  await rm(localPath(key), { force: true });
  await rm(localPath(key) + ".type", { force: true });
}
