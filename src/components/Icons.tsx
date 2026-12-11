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
export const IconPin = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.2" />
  </svg>
);
export const IconClock = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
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
export const IconExpand = ({ size, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
  </svg>
);
