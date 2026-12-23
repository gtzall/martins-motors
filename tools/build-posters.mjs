// Draws the share images of the first stock (public/images/cartaz-*.jpg) with the same code the panel uses for every other car.
// Run against the dev server (npm run dev) after changing src/lib/poster.ts, then copy the printed keys into POSTERS in server/vehicles.ts:
//   BROWSER=path/to/chromium node tools/build-posters.mjs http://localhost:5182
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

if (!process.env.BROWSER) throw new Error("set BROWSER to the path of a Chromium based browser");
const url = process.argv[2] ?? "http://localhost:5182";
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
  const { vehicles } = await fetch("/api/vehicles").then((r) => r.json());
  const out = [];
  for (const v of vehicles.filter((v) => /^[1-5]$/.test(v.id))) {
    const bytes = new Uint8Array(await (await drawPoster(v)).arrayBuffer());
    out.push({ id: v.id, key: posterKey(v), data: btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")) });
  }
  return out;
})()` } }));
const { result, error } = await answer;
if (error || result.exceptionDetails) throw new Error(JSON.stringify(error ?? result.exceptionDetails));
for (const { id, key, data } of result.result.value) {
  writeFileSync(fileURLToPath(new URL(`../public/images/cartaz-${id}.jpg`, import.meta.url)), Buffer.from(data, "base64"));
  console.log(`  "${id}": "${key}",`);
}
ws.close();
proc.kill();
