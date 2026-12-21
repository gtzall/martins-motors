import { useLayoutEffect, useRef, type RefObject } from "react";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Moves list items from where the visitor last saw them to their new place whenever `order` changes. */
export function useFlip(list: RefObject<HTMLElement | null>, order: string) {
  const tops = useRef<Map<Element, number> | null>(null);
  useLayoutEffect(() => {
    const items = [...(list.current?.children ?? [])] as HTMLElement[];
    const before = tops.current;
    tops.current = new Map(items.map((el) => [el, el.offsetTop]));
    if (!before || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const el of items) {
      const old = before.get(el);
      // A row still in flight starts from its visible position, not from its slot.
      const flying = new DOMMatrix(getComputedStyle(el).transform).m42;
      el.getAnimations().forEach((a) => a.id === "flip" && a.cancel());
      if (old == null) {
        el.animate([{ opacity: 0, transform: "translateX(-28px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: EASE, id: "flip" });
        continue;
      }
      const dy = old + flying - el.offsetTop;
      if (Math.abs(dy) > 0.5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 520, easing: EASE, id: "flip" });
    }
  }, [list, order]);
}
