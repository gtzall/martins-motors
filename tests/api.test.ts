import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import auth from "../api/auth";
import { clientIp, LIMITS, rateLimit, resetRateLimit } from "../server/auth";
import image from "../api/image";
import upload from "../api/upload";
import vehicles from "../api/vehicles";

const ORIGIN = "http://localhost:5182";

function req(path: string, init: { method?: string; body?: unknown; cookie?: string; origin?: string | null; headers?: Record<string, string>; raw?: BodyInit; type?: string } = {}) {
  const headers = new Headers({ host: "localhost:5182", ...init.headers });
  if (init.origin !== null) headers.set("origin", init.origin ?? ORIGIN);
  if (init.cookie) headers.set("cookie", init.cookie);
  let body: BodyInit | undefined = init.raw;
  if (init.body !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(init.body);
  } else if (init.type) headers.set("content-type", init.type);
  return new Request(ORIGIN + path, { method: init.method ?? "GET", headers, body });
}

const cookieFrom = (res: Response) => res.headers.get("set-cookie")!.split(";")[0];
const PASSWORD = `pw-${Math.random().toString(36).slice(2)}-local-test`;

beforeEach(() => resetRateLimit("shared"));
afterEach(() => vi.unstubAllEnvs());

describe("admin setup and login", () => {
  let cookie = "";

  it("keeps a published site closed to strangers until the setup code is typed", async () => {
    const setup = (code?: string) => auth.fetch(req("/api/auth", { method: "POST", headers: { "x-vercel-forwarded-for": "2.2.2.2" }, body: { action: "setup", password: PASSWORD, code } }));
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.stubEnv("ADMIN_SETUP_CODE", "");
    // The root secret is missing on this pretend server, so only the state is asked here.
    const { setupState, setupCodeMatches } = await import("../server/auth");
    expect(setupState()).toBe("closed");
    vi.stubEnv("ADMIN_SETUP_CODE", "short");
    expect(setupState()).toBe("closed");
    vi.stubEnv("ADMIN_SETUP_CODE", "a-long-setup-code");
    expect(setupState()).toBe("code");
    expect(setupCodeMatches("a-long-setup-code")).toBe(true);
    expect(setupCodeMatches("a-long-setup-cod")).toBe(false);

    vi.stubEnv("VERCEL", "");
    expect((await setup()).status).toBe(403);
    expect((await setup("wrong")).status).toBe(403);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_SETUP_CODE", "");
    expect((await setup("")).status).toBe(503);
    expect((await (await auth.fetch(req("/api/auth"))).json()).adminExists).toBe(false);
  });

  it("starts with no admin and opens setup once", async () => {
    expect(await (await auth.fetch(req("/api/auth"))).json()).toEqual({ adminExists: false, authenticated: false, setup: "open" });
    const short = await auth.fetch(req("/api/auth", { method: "POST", body: { action: "setup", password: "short" } }));
    expect(short.status).toBe(400);
    const ok = await auth.fetch(req("/api/auth", { method: "POST", body: { action: "setup", password: PASSWORD } }));
    expect(ok.status).toBe(201);
    const set = ok.headers.get("set-cookie")!;
    expect(set).toMatch(/HttpOnly/);
    expect(set).toMatch(/Secure/);
    expect(set).toMatch(/SameSite=Lax/);
    cookie = cookieFrom(ok);
    const again = await auth.fetch(req("/api/auth", { method: "POST", body: { action: "setup", password: "attacker-password-123" } }));
    expect(again.status).toBe(409);
  });

  it("logs in with the right password only", async () => {
    const bad = await auth.fetch(req("/api/auth", { method: "POST", body: { action: "login", password: "wrong-password" } }));
    expect(bad.status).toBe(401);
    const good = await auth.fetch(req("/api/auth", { method: "POST", body: { action: "login", password: PASSWORD } }));
    expect(good.status).toBe(200);
    const status = await (await auth.fetch(req("/api/auth", { cookie: cookieFrom(good) }))).json();
    expect(status.authenticated).toBe(true);
  });

  it("rate-limits repeated attempts, even when the client invents a new address each time", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      statuses.push((await auth.fetch(req("/api/auth", { method: "POST", headers: { "x-forwarded-for": `9.9.9.${i}`, "x-real-ip": `8.8.8.${i}`, "x-vercel-forwarded-for": `7.7.7.${i}` }, body: { action: "login", password: "nope-nope" } }))).status);
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses[6]).toBe(429);
    expect(clientIp(req("/", { headers: { "x-forwarded-for": "6.6.6.6", "x-vercel-forwarded-for": "1.2.3.4" } }), true)).toBe("1.2.3.4");
  });

  it("counts parallel tries, one IPv6 block as one address, and the account from anywhere", async () => {
    const burst = await Promise.all(Array.from({ length: 12 }, (_, i) => rateLimit(`2001:db8:1:2::${i + 1}`)));
    expect(burst.filter((x) => x.allowed)).toHaveLength(LIMITS.ip);
    let open = 0;
    for (let i = 0; i < LIMITS.account; i++) open += Number((await rateLimit(`10.0.0.${i}`)).allowed);
    expect(open).toBeLessThan(LIMITS.account);
    expect((await rateLimit("10.0.1.1", Date.now() + 16 * 60_000)).allowed).toBe(true); // a new window
  });

  it("rejects cross-site writes", async () => {
    const res = await auth.fetch(req("/api/auth", { method: "POST", origin: "https://evil.example", body: { action: "login", password: PASSWORD } }));
    expect(res.status).toBe(403);
  });

  it("guards vehicle writes", async () => {
    expect((await vehicles.fetch(req("/api/vehicles", { method: "POST" }))).status).toBe(401);
    expect((await vehicles.fetch(req("/api/vehicles?id=1", { method: "PATCH", body: { preco: 1 } }))).status).toBe(401);
    expect((await vehicles.fetch(req("/api/vehicles?id=1", { method: "DELETE" }))).status).toBe(401);
    expect((await vehicles.fetch(req("/api/vehicles?id=1", { method: "PATCH", cookie: "mm_session=forged.token", body: { preco: 1 } }))).status).toBe(401);
    expect((await upload.fetch(req("/api/upload", { method: "POST", raw: "x", type: "image/png" }))).status).toBe(401);
  });

  it("lets the admin edit, validates input, and hides drafts from the public", async () => {
    const list = await (await vehicles.fetch(req("/api/vehicles"))).json();
    expect(list.vehicles.map((v: { id: string }) => v.id)).toEqual(["1", "2", "3", "4", "5"]);

    const patched = await vehicles.fetch(req("/api/vehicles?id=2", { method: "PATCH", cookie, body: { preco: 14900, status: "reservado" } }));
    expect((await patched.json()).vehicle).toMatchObject({ preco: 14900, status: "reservado" });

    const bad = await vehicles.fetch(req("/api/vehicles?id=2", { method: "PATCH", cookie, body: { preco: -5 } }));
    expect(bad.status).toBe(400);
    for (const body of [{ troca: "talvez" }, { financia: true }, { trocaPor: "x".repeat(41) }]) expect((await vehicles.fetch(req("/api/vehicles?id=2", { method: "PATCH", cookie, body }))).status).toBe(400);
    const terms = await vehicles.fetch(req("/api/vehicles?id=3", { method: "PATCH", cookie, body: { troca: "so", trocaPor: "moto", financia: "sim" } }));
    expect((await terms.json()).vehicle).toMatchObject({ troca: "so", trocaPor: "moto", financia: "sim" });
    const extra = await vehicles.fetch(req("/api/vehicles?id=2", { method: "PATCH", cookie, body: { id: "hijack" } }));
    expect(extra.status).toBe(400);
    const xssImage = await vehicles.fetch(req("/api/vehicles?id=2", { method: "PATCH", cookie, body: { imagens: ["javascript:alert(1)"] } }));
    expect(xssImage.status).toBe(400);

    const created = (await (await vehicles.fetch(req("/api/vehicles", { method: "POST", cookie }))).json()).vehicle;
    // Nothing a new listing starts with may be read as a fact.
    expect(created).toMatchObject({ status: "rascunho", ano: 0, cambio: "", combustivel: "", portas: 0, km: null, preco: 0 });
    const half = await vehicles.fetch(req(`/api/vehicles?id=${created.id}`, { method: "PATCH", cookie, body: { marca: "Honda", modelo: "Fit", preco: 40000, status: "disponivel" } }));
    expect((await half.json()).error).toContain("ano, combustível, câmbio");
    const empty = await vehicles.fetch(req(`/api/vehicles?id=${created.id}`, { method: "PATCH", cookie, body: { status: "disponivel" } }));
    expect(empty.status).toBe(400);
    expect((await empty.json()).error).toContain("marca, modelo, preço");
    const free = await vehicles.fetch(req("/api/vehicles?id=2", { method: "PATCH", cookie, body: { preco: 0 } }));
    expect(free.status).toBe(400);
    const pub = await (await vehicles.fetch(req("/api/vehicles?all=1"))).json();
    expect(pub.vehicles.find((v: { id: string }) => v.id === created.id)).toBeUndefined();

    expect((await vehicles.fetch(req(`/api/vehicles?id=${created.id}`, { method: "DELETE", cookie }))).status).toBe(200);
    const restored = await vehicles.fetch(req(`/api/vehicles?restore=${created.id}`, { method: "POST", cookie }));
    expect((await restored.json()).vehicle.id).toBe(created.id);
    expect((await vehicles.fetch(req("/api/vehicles?trash=1"))).status).toBe(401);
    expect(await (await vehicles.fetch(req("/api/vehicles?trash=1", { cookie }))).json()).toEqual({ trash: [] });

    // Two panels saving different cars at the same moment: both changes stay.
    await Promise.all(["1", "3", "4", "5"].map((id) => vehicles.fetch(req(`/api/vehicles?id=${id}`, { method: "PATCH", cookie, body: { cor: `cor ${id}` } }))));
    const after = (await (await vehicles.fetch(req("/api/vehicles"))).json()).vehicles as { id: string; cor: string }[];
    for (const id of ["1", "3", "4", "5"]) expect(after.find((v) => v.id === id)?.cor).toBe(`cor ${id}`);
  });

  it("ends a session after seven days, for the panel and for every write", async () => {
    vi.useFakeTimers({ now: Date.now() + 7 * 86_400_000 - 60_000, toFake: ["Date"] });
    expect((await (await auth.fetch(req("/api/auth", { cookie }))).json()).authenticated).toBe(true);
    vi.setSystemTime(Date.now() + 120_000);
    expect((await (await auth.fetch(req("/api/auth", { cookie }))).json()).authenticated).toBe(false);
    expect((await vehicles.fetch(req("/api/vehicles?id=1", { method: "PATCH", cookie, body: { cor: "tarde demais" } }))).status).toBe(401);
    expect((await upload.fetch(req("/api/upload", { method: "POST", cookie, raw: "x", type: "image/png" }))).status).toBe(401);
    vi.useRealTimers();
  });

  it("logout revokes the session", async () => {
    await auth.fetch(req("/api/auth", { method: "POST", cookie, body: { action: "logout" } }));
    const status = await (await auth.fetch(req("/api/auth", { cookie }))).json();
    expect(status.authenticated).toBe(false);
  });
});

describe("images", () => {
  it("only accepts real images and only serves images/ paths", async () => {
    const login = await auth.fetch(req("/api/auth", { method: "POST", body: { action: "login", password: PASSWORD } }));
    const cookie = cookieFrom(login);
    const html = await upload.fetch(req("/api/upload", { method: "POST", cookie, raw: "<script>alert(1)</script>", type: "image/png" }));
    expect(html.status).toBe(415);
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
    const ok = await upload.fetch(req("/api/upload", { method: "POST", cookie, raw: png, type: "image/png" }));
    expect(ok.status).toBe(201);
    const { ref } = await ok.json();
    const served = await image.fetch(req(ref));
    expect(served.headers.get("content-type")).toBe("image/png");
    expect(served.headers.get("x-content-type-options")).toBe("nosniff");
    for (const p of ["../admin/account.json", "admin/account.json", "images/%2e%2e", "https://evil.example/x.png"]) {
      expect((await image.fetch(req(`/api/image?p=${encodeURIComponent(p)}`))).status).toBe(404);
    }
  });
});
