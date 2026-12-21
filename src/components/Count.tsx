import { useLayoutEffect, useRef, useState } from "react";

const NUM = /\d[\d.]*/;

/** Text whose first number counts up the first time it scrolls into view. A year counts its last 25 years, not from zero. */
export function Count({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const match = NUM.exec(text);
  const end = match ? Number(match[0].replace(/\./g, "")) : 0;
  const isYear = match != null && !match[0].includes(".") && end > 1900 && end < 2100;
  const [shown, setShown] = useState<number | null>(null);

  // Layout effect: the final number must not flash before the count starts.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !match || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = isYear ? end - 25 : 10 ** (String(end).length - 1); // same digit count, so the width holds
    let raf = 0;
    setShown(from);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / 1100);
        const eased = 1 - Math.pow(1 - k, 4);
        setShown(k < 1 ? Math.round(from + (end - from) * eased) : null);
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      setShown(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  if (!match) return <>{text}</>;
  const value = shown == null ? match[0] : isYear ? String(shown) : shown.toLocaleString("pt-BR");
  return (
    <span ref={ref} className="count">
      {/* Screen readers get the final value once; the rolling digits are for the eye. */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, match.index) + value + text.slice(match.index + match[0].length)}</span>
    </span>
  );
}
