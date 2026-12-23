import type { CarPose, CarScene } from "./carScene";

export type { CarPose };
export type RemoteCar = Omit<CarScene, "shoot" | "setSize">;

/** Puts a canvas in `host` and gives it to a worker that draws the car there. The page thread only sends orders. */
export function openCar(host: HTMLElement, opts: { paint: string; pose: CarPose; still: boolean; onReady: () => void; onLost: () => void }): RemoteCar {
  const canvas = document.createElement("canvas");
  host.append(canvas);
  const worker = new Worker(new URL("./carWorker.ts", import.meta.url), { type: "module" });
  const size = (): [number, number, number] => [host.clientWidth, host.clientHeight, Math.min(devicePixelRatio || 1, matchMedia("(pointer: coarse)").matches ? 2.25 : 2)];
  const order = (name: keyof CarScene) => (...args: unknown[]) => worker.postMessage({ name, args });
  const ro = new ResizeObserver(() => host.clientWidth && order("setSize")(...size()));

  worker.onmessage = ({ data }) => {
    if (data.ready) opts.onReady();
    if (data.lost) opts.onLost();
    if (data.shot) window.dispatchEvent(new CustomEvent("car-shot", { detail: data.shot }));
  };
  const { paint, pose, still } = opts;
  const screen = canvas.transferControlToOffscreen();
  worker.postMessage({ canvas: screen, opts: { paint, pose, still, size: size() } }, [screen]);
  ro.observe(host);
  // Only for tools/shoot-poster.mjs, which takes the still picture of the first paint.
  const shoot = () => order("shoot")();
  if (new URLSearchParams(location.search).has("3d")) window.addEventListener("car-shoot", shoot);

  return {
    setPose: order("setPose"),
    setPaint: order("setPaint"),
    setPointer: order("setPointer"),
    setVisible: order("setVisible"),
    drag: order("drag"),
    release: order("release"),
    nudge: order("nudge"),
    blink: order("blink"),
    dispose: () => {
      ro.disconnect();
      window.removeEventListener("car-shoot", shoot);
      worker.terminate(); // the browser frees the drawing context with it
      canvas.remove();
    },
  };
}
