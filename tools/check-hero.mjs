// Checks that no text or control of the opening touches the car, the sign or the bar, at every size the shop cares about.
// Reads the car's real pixels, at rest, while it spins and in the reduced motion version.
// Run against a running site: node tools/check-hero.mjs http://localhost:5182   (needs BROWSER=path to any Chromium based browser)
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = process.argv[2] ?? "http://localhost:5182";
const SIZES = [[360, 640], [375, 812], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080]];
const PORT = 9489;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(process.env.BROWSER, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "hero-"))}`, "--no-first-run", "about:blank"], { stdio: "ignore" });

if (!process.env.BROWSER) throw new Error("set BROWSER to the path of a Chromium based browser");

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

// Runs in the page: every text rectangle against the opaque pixels of whatever draws the car now.
const inspect = (still) => `(() => {
  const live = ${still} ? null : document.querySelector(".avenue--live .avenue__canvas"); // without ?3d the canvas reads back empty; the poster has the same pose
  const car = live ?? document.querySelector(".avenue__poster");
  const box = car.getBoundingClientRect();
  const c = new OffscreenCanvas(Math.round(box.width), Math.round(box.height)).getContext("2d", { willReadFrequently: true });
  c.drawImage(car, 0, 0, c.canvas.width, c.canvas.height);
  const bar = document.querySelector(".nav__road").getBoundingClientRect().bottom;
  const out = [];
  if (document.querySelector(".avenue__letters").getBoundingClientRect().top < bar - 1) out.push("the sign is under the bar");
  for (const el of document.querySelectorAll(".avenue__lede, .avenue__go > *, .keys legend, .keys__chip, .keys__name")) {
    const r = el.getBoundingClientRect(), name = el.textContent.trim().slice(0, 24) || el.className;
    if (r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) out.push(name + ": off screen");
    const x = Math.max(0, r.left - box.left), y = Math.max(0, r.top - box.top), w = Math.min(box.width, r.right - box.left) - x, h = Math.min(box.height, r.bottom - box.top) - y;
    if (w < 1 || h < 1) continue;
    const px = c.getImageData(x, y, w, h).data;
    let hit = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] > 170) hit++; // the soft shadow on the road does not count
    if (hit) out.push(name + ": " + hit + " px of car");
  }
  const texts = [document.querySelector(".avenue__intro"), document.querySelector(".keys")].filter(Boolean).map((e) => e.getBoundingClientRect());
  if (texts.length > 1 && texts[0].right > texts[1].left && texts[0].bottom > texts[1].top) out.push("the two text blocks meet");
  return { mode: live ? "3D" : "poster", out };
})()`;

let failed = 0;
for (const still of [false, true])
  for (const [width, height] of SIZES) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 768 });
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: still ? "reduce" : "no-preference" }] });
    await send("Page.navigate", { url: `${url}/${still ? "" : "?3d"}` }); // ?3d keeps the canvas readable
    const ready = still ? ".keys" : ".avenue--live .keys";
    for (let i = 0; i < 80 && !(await run(`Boolean(document.querySelector("${ready}"))`)); i++) await sleep(250);
    await sleep(1200);
    const found = [];
    for (const step of still ? ["at rest"] : ["at rest", "turning"]) {
      if (step === "turning") {
        await run(`document.querySelector(".turn").click()`);
        await sleep(260);
      }
      const { mode, out } = (await run(inspect(still))) ?? { mode: "?", out: ["the opening did not load"] };
      found.push(...out.map((o) => `${step}, ${mode}: ${o}`));
    }
    failed += found.length;
    console.log(`${found.length ? "FAIL" : "ok  "} ${width}x${height}${still ? " reduced motion" : ""}${found.map((f) => `\n       ${f}`).join("")}`);
  }
await send("Browser.close").catch(() => undefined);
proc.kill();
process.exit(failed ? 1 : 0);
