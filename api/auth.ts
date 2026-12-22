import { z } from "zod";
import {
  PASSWORD_MIN,
  checkPassword,
  clearCookie,
  clientIp,
  createAdmin,
  getAdmin,
  isAdmin,
  rateLimit,
  resetRateLimit,
  revokeSessions,
  sameOrigin,
  sessionCookie,
  setupCodeMatches,
  setupState,
} from "../server/auth.js";
import { error, json, readJSON } from "../server/http.js";
import { ConflictError } from "../server/store.js";

const body = z.object({
  action: z.enum(["setup", "login", "logout"]),
  password: z.string().max(200).optional(),
  code: z.string().max(200).optional(),
});

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method === "GET") {
      const [admin, authenticated] = await Promise.all([getAdmin(), isAdmin(req)]);
      return json({ adminExists: Boolean(admin), authenticated, ...(admin ? {} : { setup: setupState() }) });
    }
    if (req.method !== "POST") return error("Método não permitido", 405);
    if (!sameOrigin(req)) return error("Origem inválida", 403);
    const parsed = body.safeParse(await readJSON(req));
    if (!parsed.success) return error("Pedido inválido", 400);
    const { action, password = "", code = "" } = parsed.data;

    if (action === "logout") {
      if (await isAdmin(req)) await revokeSessions();
      return json({ ok: true }, 200, { "Set-Cookie": clearCookie });
    }

    const ip = clientIp(req);
    const limit = await rateLimit(ip);
    if (!limit.allowed) {
      return error(`Muitas tentativas. Tente de novo em ${Math.ceil(limit.retryAfter / 60)} min.`, 429, {
        "Retry-After": String(limit.retryAfter),
      });
    }

    if (action === "setup") {
      const setup = setupState();
      if (setup === "closed") return error("O primeiro acesso está fechado: falta o código de instalação no servidor.", 503);
      if (setup === "code" && !setupCodeMatches(code)) return error("Código de instalação incorreto.", 403);
      if (password.length < PASSWORD_MIN) return error(`A senha precisa de pelo menos ${PASSWORD_MIN} caracteres.`, 400);
      try {
        const admin = await createAdmin(password);
        await resetRateLimit(ip);
        return json({ ok: true }, 201, { "Set-Cookie": sessionCookie(admin) });
      } catch (err) {
        if (err instanceof ConflictError) return error("O administrador já foi criado.", 409);
        throw err;
      }
    }

    const admin = await checkPassword(password);
    if (!admin) return error("Senha incorreta.", 401);
    await resetRateLimit(ip);
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(admin) });
  },
};
