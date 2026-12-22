// Takes the still picture of the home page (public/hero-poster.webp) and the share image (public/og.jpg) from the real 3D scene.
// Run against a running site after changing the car, its light or its paint:
//   BROWSER=path/to/chromium node tools/shoot-poster.mjs http://localhost:5182
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

if (!process.env.BROWSER) throw new Error("set BROWSER to the path of a Chromium based browser");
const url = process.argv[2] ?? "http://localhost:5182";
const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));
const PORT = 9488;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(process.env.BROWSER, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "poster-"))}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
let tab;
for (let i = 0; i < 60 && !tab; i++) {
  await sleep(250);
  tab = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === "page"), () => undefined);
}
if (!tab) throw new Error("the browser did not start");
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  waiting.get(d.id)?.(d.result);
  waiting.delete(d.id);
};
const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
const open = async (width, height) => {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: `${url}/?3d` });
  for (let i = 0; i < 80 && !(await run(`Boolean(document.querySelector(".show.is-live .dot"))`)); i++) await sleep(250);
  await sleep(2500); // the paint sweep and the blink have ended
};

await open(1819, 1137); // the car's box is 1600 by 800 here
const posters = await run(`new Promise((done) => {
  window.addEventListener("car-shot", async ({ detail }) => {
    const picture = await createImageBitmap(detail);
    done([1600, 800].map((width) => {
      const c = Object.assign(document.createElement("canvas"), { width, height: width / 2 });
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(picture, 0, 0, width, width / 2);
      return c.toDataURL("image/webp", 0.86).split(",")[1];
    }));
  }, { once: true });
  window.dispatchEvent(new Event("car-shoot"));
})`);
["hero-poster.webp", "hero-poster-800.webp"].forEach((name, i) => writeFileSync(out(name), Buffer.from(posters[i], "base64")));

await open(1200, 760);
await run(`document.head.insertAdjacentHTML("beforeend", "<style>.nav,.show__foot{display:none}.show{--nav-h:14px}</style>")`);
await sleep(900);
const og = await send("Page.captureScreenshot", { format: "jpeg", quality: 84, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
writeFileSync(out("og.jpg"), Buffer.from(og.data, "base64"));
await send("Browser.close").catch(() => undefined);
proc.kill();
