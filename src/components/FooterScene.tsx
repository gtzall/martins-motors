// Illustrated street at the city edge, late afternoon: a Guarulhos-like skyline, poles and wires,
// a plane on approach to GRU, a car passing and windows switching on. Decorative only.

const wire = (x1: number, y1: number, x2: number, y2: number, sag = 18) =>
  `M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.max(y1, y2) + sag} ${x2} ${y2}`;

const POLES = [140, 520, 900, 1280];

const FAR = [
  [0, 330, 70, 40], [70, 300, 46, 70], [116, 318, 90, 52], [206, 270, 38, 100], [244, 310, 120, 60],
  [364, 286, 54, 84], [418, 322, 140, 48], [558, 260, 30, 110], [588, 300, 96, 70], [684, 316, 130, 54],
  [814, 278, 60, 92], [874, 306, 110, 64], [984, 250, 44, 120], [1028, 300, 150, 70], [1178, 284, 70, 86],
  [1248, 318, 120, 52], [1368, 268, 52, 102], [1420, 304, 180, 66],
];

const HOUSES: { x: number; w: number; h: number; c: string; win: number[] }[] = [
  { x: 0, w: 150, h: 120, c: "#cbb59a", win: [24, 84] },
  { x: 150, w: 120, h: 92, c: "#b8a48c", win: [30] },
  { x: 270, w: 190, h: 140, c: "#d4c2a6", win: [28, 88, 140] },
  { x: 460, w: 110, h: 86, c: "#a99782", win: [40] },
  { x: 570, w: 170, h: 124, c: "#c6ae92", win: [30, 100] },
  { x: 740, w: 140, h: 100, c: "#b5a089", win: [36, 92] },
  { x: 880, w: 200, h: 150, c: "#cfbb9f", win: [26, 86, 146] },
  { x: 1080, w: 120, h: 96, c: "#ab9883", win: [44] },
  { x: 1200, w: 170, h: 130, c: "#c9b397", win: [30, 104] },
  { x: 1370, w: 230, h: 108, c: "#b7a28a", win: [40, 120, 180] },
];

export function FooterScene() {
  const ground = 470;
  return (
    <svg className="scene" viewBox="0 0 1600 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d6d2c8" />
          <stop offset="0.65" stopColor="#ead3b6" />
          <stop offset="1" stopColor="#efc39b" />
        </linearGradient>
        <linearGradient id="road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2825" />
          <stop offset="1" stopColor="#1b1a18" />
        </linearGradient>
      </defs>

      <rect width="1600" height="600" fill="url(#sky)" />
      <circle cx="1180" cy="300" r="46" fill="#f2b58a" opacity="0.85" />

      <g className="scene__plane">
        <path d="M0 0l38 4 10-9h6l-5 11 18 2 6-5h4l-3 7 3 7h-4l-6-5-18 2 5 11h-6l-10-9-38 4z" fill="#5a554d" transform="scale(0.9)" />
        <circle className="scene__blink" cx="2" cy="4" r="2" fill="#c8361a" />
      </g>

      <path d="M0 340 Q200 300 420 326 T860 312 T1300 318 T1600 300 V600 H0z" fill="#c4b6a4" opacity="0.7" />
      <g fill="#ab9d8b">
        {FAR.map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h + 40} />
        ))}
        <rect x="1006" y="214" width="4" height="40" />
        <ellipse cx="640" cy="236" rx="26" ry="16" />
        <rect x="628" y="250" width="6" height="40" />
        <rect x="646" y="250" width="6" height="40" />
      </g>

      <text className="scene__word" x="800" y="420" textAnchor="middle" fontSize="430">
        MARTINS
      </text>

      <g>
        {HOUSES.map((h, i) => (
          <g key={i}>
            <rect x={h.x} y={ground - h.h} width={h.w} height={h.h} fill={h.c} />
            <rect x={h.x} y={ground - h.h} width={h.w} height="6" fill="#00000014" />
            {h.win.map((wx, j) => (
              <rect
                key={j}
                className={(i + j) % 3 === 0 ? "scene__window scene__window--on" : "scene__window"}
                style={{ animationDelay: `${(i * 1.7 + j * 2.3) % 9}s` }}
                x={h.x + wx}
                y={ground - h.h + 26}
                width="26"
                height="30"
              />
            ))}
          </g>
        ))}
      </g>

      <rect x="0" y={ground} width="1600" height="22" fill="#9b9288" />
      <rect x="0" y={ground + 22} width="1600" height="6" fill="#d9d2c6" />
      <rect x="0" y={ground + 28} width="1600" height="72" fill="url(#road)" />
      <path className="scene__lane" d="M0 534 H1600" stroke="#e6c25c" strokeWidth="3" strokeDasharray="36 28" />

      <g stroke="#3b3833" fill="none" strokeWidth="1.4">
        {POLES.slice(0, -1).map((x, i) => (
          <g key={x}>
            <path d={wire(x, 260, POLES[i + 1], 260, 26)} />
            <path d={wire(x, 272, POLES[i + 1], 272, 30)} />
          </g>
        ))}
      </g>
      {POLES.map((x) => (
        <g key={x} fill="#3b3833">
          <rect x={x - 3} y="250" width="6" height={ground - 250 + 22} />
          <rect x={x - 22} y="258" width="44" height="4" />
        </g>
      ))}
      <g className="scene__birds" fill="#3b3833">
        <circle cx="690" cy="291" r="3.2" />
        <circle cx="702" cy="292" r="3.2" />
      </g>

      <g className="scene__car">
        <path d="M0 0h18l14-14h46l18 14h20v18H0z" fill="#c8361a" />
        <path d="M36 -12h18v10H28zM58 -12h18l12 10H58z" fill="#2a2825" opacity="0.8" />
        <circle cx="26" cy="18" r="8" fill="#171614" />
        <circle cx="94" cy="18" r="8" fill="#171614" />
        <rect x="112" y="4" width="4" height="4" fill="#ffd9a6" />
      </g>
    </svg>
  );
}
