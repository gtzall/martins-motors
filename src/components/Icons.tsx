// Hand-drawn 24px icon set, 1.6 stroke, square caps: keeps the spec-sheet look consistent.
type P = { size?: number; className?: string };
const base = (size = 20) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "square" as const,
  "aria-hidden": true,
});

export const IconWhatsApp = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M4 20l1.2-3.8A8 8 0 1 1 8 19z" strokeLinejoin="round" />
    <path d="M9 9.2c0 3 2.6 5.6 5.6 5.6l1.2-1.4-1.8-1-1 .8c-1-.4-1.9-1.3-2.3-2.3l.8-1-1-1.8z" strokeLinejoin="round" strokeWidth={1.2} />
  </svg>
);
export const IconClose = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const IconMenu = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M4 8h16M4 16h16" />
  </svg>
);
export const IconChevron = ({ size, className, dir = "right" }: P & { dir?: "left" | "right" }) => (
  <svg {...base(size)} className={className} style={dir === "left" ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);
export const IconPlus = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const IconTrash = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" />
  </svg>
);
export const IconUpload = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 16V4M7 9l5-5 5 5M4 15v5h16v-5" />
  </svg>
);
export const IconSearch = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 1 1 0-13zM15.5 15.5L20.5 20.5" />
  </svg>
);
export const IconHeart = ({ size, className, filled = false }: P & { filled?: boolean }) => (
  <svg {...base(size)} className={className}>
    <path d="M12 20L4.4 12.2A4.7 4.7 0 0 1 11 5.5l1 1 1-1a4.7 4.7 0 0 1 6.6 6.7z" strokeLinejoin="round" fill={filled ? "currentColor" : "none"} />
  </svg>
);
export const IconShare = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 15V4M7.5 8L12 3.5 16.5 8M6 11.5v8.5h12v-8.5" />
  </svg>
);
export const IconExpand = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
  </svg>
);
