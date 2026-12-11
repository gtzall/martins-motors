import { getBytes } from "../server/store.js";

const PATH = /^images\/[a-f0-9]{24}\.(jpg|png|webp)$/;

export default {
  async fetch(req: Request): Promise<Response> {
    const p = new URL(req.url).searchParams.get("p") ?? "";
    if (req.method !== "GET" || !PATH.test(p)) return new Response("Not found", { status: 404 });
    const file = await getBytes(p);
    if (!file || !file.contentType.startsWith("image/")) return new Response("Not found", { status: 404 });
    return new Response(file.body as BodyInit, {
      headers: {
        "Content-Type": file.contentType,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  },
};
