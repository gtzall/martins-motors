import { createCarScene, type CarScene } from "./carScene";

// The page only sends orders; every one is a method of the scene and its arguments.
const scope = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage: (m: unknown) => void };
let car: CarScene | undefined;
const early: [keyof CarScene, unknown[]][] = [];

// Shaders are built in the same graphics process that draws the page, so a scroll during it freezes. Each step waits for a page that stands still.
let scrolled = -Infinity;
const calm = async () => {
  while (performance.now() - scrolled < 400) await new Promise((r) => setTimeout(r, 100));
};

const run = async (name: keyof CarScene, args: unknown[]) => {
  const answer = await (car![name] as (...a: unknown[]) => unknown)(...args);
  if (name === "shoot") scope.postMessage({ shot: answer });
};

scope.onmessage = async ({ data }) => {
  if (data.name === "setPose") scrolled = performance.now();
  if (!data.canvas) return void (car ? run(data.name, data.args) : early.push([data.name, data.args]));
  try {
    car = await createCarScene(data.canvas, { ...data.opts, calm, onLost: () => scope.postMessage({ lost: true }) });
    for (const [name, args] of early) await run(name, args);
    scope.postMessage({ ready: true });
  } catch (err) {
    scope.postMessage({ lost: true, why: String(err) });
  }
};
