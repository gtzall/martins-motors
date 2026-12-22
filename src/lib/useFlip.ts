import { useLayoutEffect, useRef, type RefObject } from "react";
import { isMorphing } from "./morph";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
type Spot = { x: number; y: number; w: number; h: number };

/** Moves list items from where the visitor last saw them to their new place whenever `order` changes. Items that left drop off as copies. */
export function useFlip(list: RefObject<HTMLElement | null>, order: string) {
  const last = useRef<Map<HTMLElement, Spot> | null>(null);
  useLayoutEffect(() => {
    const root = list.current;
    if (!root) return;
    const items = ([...root.children] as HTMLElement[]).filter((el) => !el.dataset.ghost);
    const before = last.current;
    last.current = new Map(items.map((el) => [el, { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }]));
    if (!before || isMorphing() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    root.querySelectorAll(":scope > [data-ghost]").forEach((el) => el.remove());
    for (const [el, old] of before) {
      if (root.contains(el)) continue;
      const ghost = el.cloneNode(true) as HTMLElement;
      ghost.dataset.ghost = "1";
      ghost.inert = true;
      ghost.ariaHidden = "true";
      Object.assign(ghost.style, { position: "absolute", left: `${old.x}px`, top: `${old.y}px`, width: `${old.w}px`, height: `${old.h}px` });
      root.append(ghost);
      ghost.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(26px) rotate(2.5deg) scale(0.94)" }], { duration: 320, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)", fill: "forwards" }).onfinish = () => ghost.remove();
    }

    for (const el of items) {
      const old = before.get(el);
      // An item still in flight starts from its visible position, not from its slot.
      const flying = new DOMMatrix(getComputedStyle(el).transform);
      el.getAnimations().forEach((a) => a.id === "flip" && a.cancel());
      if (!old) {
        el.animate([{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: EASE, id: "flip" });
        continue;
      }
      const dx = old.x + flying.m41 - el.offsetLeft;
      const dy = old.y + flying.m42 - el.offsetTop;
      if (Math.abs(dx) + Math.abs(dy) > 0.5) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 520, easing: EASE, id: "flip" });
    }
  }, [list, order]);
}
