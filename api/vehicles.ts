import { isAdmin, sameOrigin } from "../server/auth.js";
import { error, json, readJSON } from "../server/http.js";
import {
  createVehicle,
  deleteVehicle,
  IncompleteError,
  listTrash,
  listVehicles,
  restoreVehicle,
  updateVehicle,
  vehiclePatch,
} from "../server/vehicles.js";

const ID = /^[a-z0-9]{1,20}$/;

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const admin = await isAdmin(req);

    if (req.method === "GET") {
      if (url.searchParams.has("trash")) return admin ? json({ trash: await listTrash() }) : error("Faça login como administrador.", 401);
      const vehicles = await listVehicles({ includeDrafts: admin && url.searchParams.get("all") === "1" });
      return json({ vehicles });
    }

    if (!admin) return error("Faça login como administrador.", 401);
    if (!sameOrigin(req)) return error("Origem inválida", 403);

    const id = url.searchParams.get("id") ?? "";
    if (req.method === "POST") {
      const restore = url.searchParams.get("restore");
      if (restore) {
        if (!ID.test(restore)) return error("ID inválido", 400);
        const vehicle = await restoreVehicle(restore);
        return vehicle ? json({ vehicle }) : error("Não está mais na lixeira.", 404);
      }
      return json({ vehicle: await createVehicle() }, 201);
    }

    if (!ID.test(id)) return error("ID inválido", 400);

    if (req.method === "PATCH") {
      const parsed = vehiclePatch.safeParse(await readJSON(req));
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return error(`Campo inválido: ${issue?.path.join(".") || "dados"}`, 400);
      }
      try {
        const vehicle = await updateVehicle(id, parsed.data);
        return vehicle ? json({ vehicle }) : error("Veículo não encontrado.", 404);
      } catch (err) {
        if (err instanceof IncompleteError) return error(err.message, 400);
        throw err;
      }
    }

    if (req.method === "DELETE") {
      return (await deleteVehicle(id)) ? json({ ok: true }) : error("Veículo não encontrado.", 404);
    }

    return error("Método não permitido", 405);
  },
};
