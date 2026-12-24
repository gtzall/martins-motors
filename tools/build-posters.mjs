// Draws the share images of the first stock (public/images/cartaz-*.jpg) with the same code the panel uses for every other car,
// from the stock in the repository, never from a local store. It also writes the key of each one into POSTERS in server/vehicles.ts.
// Run after changing src/lib/poster.ts or src/mock/vehicleData.js:
//   BROWSER=path/to/chromium node tools/build-posters.mjs
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

if (!process.env.BROWSER) throw new Error("set BROWSER to the path of a Chromium based browser");
const site = await createServer({ server: { port: 5189 }, logLevel: "error" });
await site.listen();
const url = site.resolvedUrls.local[0].replace(/\/$/, "");
const { seedFromMock } = await site.ssrLoadModule("/server/vehicles.ts");
const PORT = 9489;
const proc = spawn(process.env.BROWSER, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "cartaz-"))}`, "--no-first-run", `${url}/termos`], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tab;
for (let i = 0; i < 60 && !tab; i++) {
  await sleep(250);
  tab = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === "page"), () => undefined);
}
if (!tab) throw new Error("the browser did not start");
await sleep(4000);
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const answer = new Promise((r) => (ws.onmessage = (m) => r(JSON.parse(m.data))));
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { awaitPromise: true, returnByValue: true, expression: `(async () => {
  const { drawPoster } = await import("/src/lib/poster.ts");
  const { posterKey } = await import("/src/lib/vehicle.ts");
  const out = [];
  for (const v of ${JSON.stringify(seedFromMock())}) {
    const bytes = new Uint8Array(await (await drawPoster(v)).arrayBuffer());
    out.push({ id: v.id, key: posterKey(v), data: btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")) });
  }
  return out;
})()` } }));
const { result, error } = await answer;
if (error || result.exceptionDetails) throw new Error(JSON.stringify(error ?? result.exceptionDetails));
const file = fileURLToPath(new URL("../server/vehicles.ts", import.meta.url));
let code = readFileSync(file, "utf8");
for (const { id, key, data } of result.result.value) {
  writeFileSync(fileURLToPath(new URL(`../public/images/cartaz-${id}.jpg`, import.meta.url)), Buffer.from(data, "base64"));
  code = code.replace(new RegExp(`(const POSTERS[^}]*"${id}": ")[^"]*`), `$1${key}`);
}
writeFileSync(file, code);
ws.close();
proc.kill();
await site.close();
