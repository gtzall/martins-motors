// Low Guarulhos rooftops at dusk: flat slabs, water tanks, aerials, a few lit windows. Decorative.
const ROOFS: [x: number, w: number, h: number, kind?: "tank" | "gable" | "aerial"][] = [
  [0, 120, 92, "tank"], [120, 90, 64], [210, 150, 110, "aerial"], [360, 84, 74, "gable"], [444, 130, 96, "tank"], [574, 70, 58],
  [644, 160, 128, "aerial"], [804, 96, 80, "gable"], [900, 120, 100], [1020, 84, 66, "tank"], [1104, 170, 138], [1274, 90, 76, "gable"],
  [1364, 140, 104, "tank"], [1504, 80, 62], [1584, 150, 116, "aerial"], [1734, 96, 78], [1830, 120, 98, "gable"], [1950, 90, 70, "tank"],
  [2040, 160, 124], [2200, 110, 84, "aerial"], [2310, 90, 60],
];

export function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 2400 220" preserveAspectRatio="xMinYMax slice" aria-hidden="true" focusable="false">
      <path className="skyline__hill" d="M0 120Q300 40 640 96T1300 70 2000 90 2400 60V220H0Z" />
      {ROOFS.map(([x, w, h, kind], i) => {
        const y = 220 - h;
        return (
          <g key={x}>
            <path className="skyline__house" d={kind === "gable" ? `M${x} 220V${y + 22}L${x + w / 2} ${y}L${x + w} ${y + 22}V220Z` : `M${x} 220V${y}H${x + w}V220Z`} />
            {kind === "tank" && <path className="skyline__tank" d={`M${x + 18} ${y}l4-20h30l4 20zM${x + 20} ${y - 23}h34v4h-34z`} />}
            {kind === "aerial" && <path className="skyline__line" d={`M${x + w - 26} ${y}v-46M${x + w - 40} ${y - 40}h28M${x + w - 36} ${y - 30}h20`} />}
            {[0, 1, 2].map((j) => x + 18 + j * 34 < x + w - 16 && h > 70 && <rect key={j} className={(i * 3 + j) % 4 === 0 ? "skyline__win skyline__win--on" : "skyline__win"} x={x + 18 + j * 34} y={y + 30} width="14" height="18" />)}
          </g>
        );
      })}
    </svg>
  );
}
