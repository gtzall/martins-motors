import { randomBytes } from "node:crypto";
import { isAdmin, sameOrigin } from "../server/auth.js";
import { error, json } from "../server/http.js";
import { sniffImage } from "../server/images.js";
import { putBytes } from "../server/store.js";

const MAX_BYTES = 4 * 1024 * 1024;

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method !== "POST") return error("Método não permitido", 405);
    if (!(await isAdmin(req))) return error("Faça login como administrador.", 401);
    if (!sameOrigin(req)) return error("Origem inválida", 403);
    const declared = Number(req.headers.get("content-length") ?? 0);
    if (declared > MAX_BYTES) return error("Foto maior que 4 MB.", 413);
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length === 0 || buf.length > MAX_BYTES) return error("Foto vazia ou maior que 4 MB.", 413);
    const kind = sniffImage(buf);
    if (!kind) return error("Envie JPG, PNG ou WebP.", 415);
    const pathname = `images/${randomBytes(12).toString("hex")}.${kind.ext}`;
    await putBytes(pathname, buf, kind.type, { overwrite: false });
    return json({ ref: `/api/image?p=${pathname}` }, 201);
  },
};
