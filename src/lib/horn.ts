// A short, soft two-note horn when the visitor opens WhatsApp. Silent unless the visitor turned it on.
const KEY = "mm-buzina";

export const hornOn = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false; // storage blocked: stay silent
  }
};
export const setHorn = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // Not remembered, nothing else to do.
  }
};

let ctx: AudioContext | undefined;
export function beep() {
  ctx ??= new AudioContext();
  void ctx.resume();
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t);
  for (const at of [0, 0.17]) {
    out.gain.linearRampToValueAtTime(0.05, t + at + 0.015);
    out.gain.setValueAtTime(0.05, t + at + 0.09);
    out.gain.linearRampToValueAtTime(0, t + at + 0.13);
  }
  out.connect(ctx.destination);
  for (const f of [420, 525]) {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    o.connect(out);
    o.start(t);
    o.stop(t + 0.35);
  }
}

/** One listener for every WhatsApp link: the link shakes like a pressed horn, and sounds if the visitor asked for it. */
export function listenForHorn() {
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element).closest?.<HTMLElement>('a[href^="https://wa.me/"]');
    if (!a) return;
    a.classList.remove("is-honk");
    void a.offsetWidth; // restarts the animation on a second tap
    a.classList.add("is-honk");
    window.setTimeout(() => a.classList.remove("is-honk"), 800);
    if (hornOn()) beep();
  };
  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}
