import { useEffect } from "react";
import { paintTheme } from "./paint";

/** Tints the whole page, footer included, with one car's paint while the caller is on screen. */
export function usePaint(cor: string | undefined) {
  useEffect(() => {
    if (!cor) return;
    const t = paintTheme(cor);
    const root = document.documentElement.style;
    root.setProperty("--paint", t.paint);
    root.setProperty("--on-paint", t.onPaint);
    root.setProperty("--ground", t.ground);
    return () => {
      for (const k of ["--paint", "--on-paint", "--ground"]) root.removeProperty(k);
    };
  }, [cor]);
}
