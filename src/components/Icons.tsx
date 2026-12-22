// Own 24px set: 2 px stroke, round ends, no box around the sign.
type P = { size?: number; className?: string };
const base = (size = 20) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});
const line = (d: string) =>
  function Icon({ size, className }: P) {
    return (
      <svg {...base(size)} className={className}>
        <path d={d} />
      </svg>
    );
  };

export const IconWhatsApp = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
    <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm5.2 13.8c-.3.7-1.5 1.3-2 1.3-.6.1-1.2.3-4-.9-3.3-1.5-5.4-4.9-5.6-5.1-.1-.2-1.3-1.7-1.3-3.2s.8-2.3 1.1-2.6c.3-.3.6-.4.8-.4h.6c.2 0 .5 0 .7.5l.9 2.2c.1.2.1.4 0 .5l-.9 1.2c.7 1.2 1.7 2.2 3.2 2.9l1.1-1.2c.2-.2.4-.2.6-.1l2.1 1c.3.1.5.2.5.3.1.2.1.8-.1 1.6z" transform="translate(1 0) scale(.92)" />
  </svg>
);
export const IconClose = line("M6 6l12 12M18 6L6 18");
export const IconMenu = line("M4 8.5h16M4 15.5h16");
export const IconPlus = line("M12 5v14M5 12h14");
export const IconTrash = line("M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13");
export const IconUpload = line("M12 16V4M7 9l5-5 5 5M4 15v5h16v-5");
export const IconShare = line("M12 15V4M7.5 8L12 3.5 16.5 8M6 11.5v8.5h12v-8.5");
export const IconExpand = line("M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7");
export const IconTune = line("M4 8h9M17.5 8H20M4 16h2.5M11 16h9M15.25 5.750v4.5M8.75 13.750v4.5");
export const IconSearch = ({ size, className }: P) => (
  <svg {...base(size)} strokeWidth={2.4} className={className}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </svg>
);
export const IconChevron = ({ size, className, dir = "right" }: P & { dir?: "left" | "right" }) => (
  <svg {...base(size)} className={className} style={dir === "left" ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);
export const IconHeart = ({ size, className, filled = false }: P & { filled?: boolean }) => (
  <svg {...base(size)} className={className} fill={filled ? "currentColor" : "none"}>
    <path d="M12 20S4 15 4 9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20z" />
  </svg>
);
