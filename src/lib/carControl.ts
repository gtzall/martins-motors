import { useRef, type PointerEvent, type RefObject } from "react";
import type { RemoteCar } from "./carRemote";

// ?3d forces the full version: used for testing and for capturing the poster.
const forced = () => new URLSearchParams(location.search).has("3d");
export const prefersStill = () => !forced() && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 3D only when the visitor can afford it: a canvas a worker can draw on, no data saver, a few CPU cores. */
export function canRun3D() {
  if (!("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return false;
  if (forced()) return true;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return false;
  if ((nav.hardwareConcurrency ?? 4) < 4 || (nav.deviceMemory ?? 8) < 4) return false;
  return true;
}

/** Pointer handlers that turn the car: a full circle across the canvas width, a push on a plain tap. */
export function useCarDrag(scene: RefObject<RemoteCar | null>) {
  const grab = useRef<{ x: number; t: number; r: number; v: number } | null>(null);
  const end = (e: PointerEvent<HTMLElement>) => {
    const g = grab.current;
    grab.current = null;
    if (!g) return;
    if (e.type === "pointerup" && Math.abs(e.clientX - g.x) < 6) return scene.current?.release(5);
    // Holding still before letting go means no throw.
    scene.current?.release(e.timeStamp - g.t > 90 ? 0 : g.v);
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!scene.current || e.button) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      grab.current = { x: e.clientX, t: e.timeStamp, r: 0, v: 0 };
      scene.current.drag(0);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const g = grab.current;
      if (!g) return;
      const r = ((e.clientX - g.x) / e.currentTarget.clientWidth) * Math.PI * 2;
      g.v = g.v * 0.6 + ((r - g.r) / (Math.max(1, e.timeStamp - g.t) / 1000)) * 0.4;
      g.r = r;
      g.t = e.timeStamp;
      scene.current?.drag(r);
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}
