// Builds public/models/hatch.glb: an unbranded compact hatchback, modelled from scratch as a signed distance field.
// The shape is drawn here from scratch: no third-party model, badge or texture is involved.
// Needs, outside the site's own dependencies: npm i --no-save isosurface meshoptimizer @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
// Units are metres, +z is the front. Run: node tools/build-hatch.mjs <output.glb>
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, quantize, reorder } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import isosurface from "isosurface";
import * as T from "three";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hyp = Math.hypot;

// ---- 2D helpers
function spline(pts, n = 14) {
  const c = new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, 0)), true, "centripetal");
  return c.getPoints(pts.length * n).slice(0, -1).map((p) => [p.x, p.y]);
}
function polySD(poly) {
  const n = poly.length;
  return (x, y) => {
    let d = 1e9, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[j];
      const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
      const dx = wx - ex * t, dy = wy - ey * t;
      d = Math.min(d, dx * dx + dy * dy);
      const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
function curve1(pts) { // smooth monotone-ish interpolation through points
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), n = xs.length;
  const m = xs.map((_, i) => i === 0 ? (ys[1] - ys[0]) / (xs[1] - xs[0]) : i === n - 1 ? (ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2]) : (ys[i + 1] - ys[i - 1]) / (xs[i + 1] - xs[i - 1]));
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// ---- body
const AXF = 1.2, AXR = -1.26, WR = 0.302;
const PROFILE = spline([
  [1.80, 0.21], [1.90, 0.27], [1.945, 0.40], [1.95, 0.53], [1.925, 0.655], [1.87, 0.745], [1.75, 0.812], [1.5, 0.878], [1.2, 0.935], [1.0, 0.975],
  [0.86, 1.05], [0.62, 1.215], [0.38, 1.365], [0.2, 1.44], [-0.05, 1.483], [-0.45, 1.5], [-0.9, 1.487], [-1.3, 1.445], [-1.52, 1.395], [-1.62, 1.33],
  [-1.71, 1.18], [-1.79, 1.02], [-1.855, 0.9], [-1.885, 0.78], [-1.91, 0.66], [-1.935, 0.5], [-1.915, 0.33], [-1.84, 0.235], [-1.6, 0.2], [0, 0.185], [1.5, 0.195],
]);
const side = polySD(PROFILE);
const secW = curve1([[0.17, 0.765], [0.3, 0.805], [0.48, 0.826], [0.66, 0.832], [0.8, 0.826], [0.88, 0.812], [0.945, 0.782], [1.0, 0.757], [1.15, 0.708], [1.3, 0.652], [1.42, 0.6], [1.52, 0.55]]);
const plan = curve1([[-2, 0.885], [-1.75, 0.93], [-1.4, 0.968], [-0.8, 0.995], [0, 1], [0.8, 0.995], [1.3, 0.975], [1.65, 0.93], [1.95, 0.86]]);
const arch = (z, y) => Math.min(hyp(z - AXF, y - WR), hyp(z - AXR, y - WR));
function width(z, y) {
  let w = secW(y) * plan(z);
  const a = arch(z, y);
  w += 0.021 * Math.exp(-(((a - 0.365) / 0.05) ** 2)) * sstep(0.9, 0.6, y); // arch lip
  w += 0.006 * (sstep(0.735, 0.745, y) - sstep(0.745, 0.83, y)) * sstep(1.7, 1.3, z) * sstep(-1.8, -1.4, z); // shoulder crease
  w -= 0.012 * sstep(0.43, 0.36, y) * sstep(0.86, 0.7, Math.abs(z)); // door bottoms tuck under
  return w;
}
// Openings pressed into the nose: grille, lower intake, fog and head lamp housings.
const inset = (poly, r) => { const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length; const g = polySD(poly.map(([x, y]) => { const d = hyp(x - cx, y - cy), k = (d - r * 1.35) / d; return [cx + (x - cx) * k, cy + (y - cy) * k]; })); return (x, y) => g(x, y) - r; };
const GRILLE = [[-0.5, 0.622], [-0.5, 0.728], [0.35, 0.728], [0.405, 0.7], [0.375, 0.622]];
const INTAKE = [[-0.8, 0.258], [-0.8, 0.4], [0.43, 0.4], [0.515, 0.258]];
const LAMP = [[0.45, 0.67], [0.515, 0.731], [0.665, 0.777], [0.89, 0.805], [0.89, 0.712], [0.715, 0.659], [0.51, 0.649]];
const grilleF = inset(GRILLE, 0.014), intakeF = inset(INTAKE, 0.02), lampF = inset(LAMP, 0.028);
const recess = (ax, y, z) => {
  if (z < 1.46 || y > 0.84) return 0;
  const dip = (d, depth) => depth * sstep(0.001, -0.018, d);
  return Math.max(dip(grilleF(ax, y), 0.035), dip(intakeF(ax, y), 0.04), dip(hyp(ax - 0.655, y - 0.345) - 0.06, 0.03), dip(lampF(ax, y), 0.03) * sstep(1.46, 1.56, z));
};
function body(x, y, z, S = side, pressed = true) {
  const ax = Math.abs(x);
  const crown = y > 0.6 ? 0.085 * sstep(0.6, 1.0, y) : 0;
  const bow = z > 0 ? 0.3 * sstep(0.9, 1.9, z) : 0.17 * sstep(-1.2, -1.9, z);
  const a = S(z + Math.sign(z) * bow * x * x, y + crown * x * x);
  const b = ax - width(z, y);
  const r = 0.055 + 0.06 * sstep(1.2, 1.8, Math.abs(z)) + 0.035 * sstep(0.95, 1.4, y);
  const u = Math.max(a + r, 0), v = Math.max(b + r, 0);
  const f = (Math.max(a, b) < -r ? Math.max(a, b) : hyp(u, v) - r) + (pressed ? recess(ax, y, z) : 0);
  // wheel wells
  const well = Math.max(arch(z, y) - 0.342, 0.52 - ax);
  return Math.max(f, -well);
}
const E = 0.0015;
const grad = (x, y, z) => {
  const g = [body(x + E, y, z) - body(x - E, y, z), body(x, y + E, z) - body(x, y - E, z), body(x, y, z + E) - body(x, y, z - E)];
  const l = hyp(...g) || 1;
  return [g[0] / l, g[1] / l, g[2] / l, l / (2 * E)];
};

// tabulated side distance for the marching pass
const TS = 0.005, TN = [900, 420], T0 = [-2.25, -0.2];
const tab = new Float32Array(TN[0] * TN[1]);
for (let i = 0; i < TN[0]; i++) for (let j = 0; j < TN[1]; j++) tab[i * TN[1] + j] = side(T0[0] + i * TS, T0[1] + j * TS);
const sideFast = (z, y) => {
  const a = clamp((z - T0[0]) / TS, 0, TN[0] - 1.001), b = clamp((y - T0[1]) / TS, 0, TN[1] - 1.001);
  const i = a | 0, j = b | 0, u = a - i, v = b - j, k = i * TN[1] + j;
  return (tab[k] * (1 - v) + tab[k + 1] * v) * (1 - u) + (tab[k + TN[1]] * (1 - v) + tab[k + TN[1] + 1] * v) * u;
};
const H = 0.0125;
const lo = [-H * 1.5, 0.14, -2.03], hi = [0.91, 1.56, 2.03];
const dims = lo.map((v, i) => Math.ceil((hi[i] - v) / H));
console.time("march");
const raw = isosurface.surfaceNets(dims, (x, y, z) => body(x, y, z, sideFast), [lo, hi]);
console.timeEnd("march");
let P = raw.positions.map((p) => [...p]);
for (const p of P) for (let k = 0; k < 4; k++) { const g = grad(...p), f = body(...p); const s = clamp(f / Math.max(0.5, g[3]), -0.01, 0.01); p[0] -= g[0] * s; p[1] -= g[1] * s; p[2] -= g[2] * s; }
let F = raw.cells.map((c) => [...c, "Paint"]);
// orientation
{ let bad = 0; for (const [a, b, c] of F.slice(0, 4000)) { const u = P[b].map((v, i) => v - P[a][i]), w = P[c].map((v, i) => v - P[a][i]); const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const g = grad(...P[a]); if (n[0] * g[0] + n[1] * g[1] + n[2] * g[2] < 0) bad++; } if (bad > 2000) F = F.map(([a, b, c, t]) => [a, c, b, t]); }

// ---- split triangles along the zero line of a field; negative side of `from` becomes `to`
function carve(field, to, from = ["Paint"]) {
  const val = P.map((p) => field(...p)), cut = new Map(), out = [];
  const mid = (a, b) => {
    const k = a < b ? a * 4e6 + b : b * 4e6 + a;
    if (!cut.has(k)) { let t0 = 0, t1 = 1; const A = P[a], B = P[b], at = (t) => A.map((v, i) => v + (B[i] - v) * t), neg = val[a] < 0; for (let i = 0; i < 12; i++) { const m = (t0 + t1) / 2; if ((field(...at(m)) < 0) === neg) t0 = m; else t1 = m; } cut.set(k, P.push(at((t0 + t1) / 2)) - 1); val.push(0); }
    return cut.get(k);
  };
  for (const f of F) {
    if (!from.includes(f[3])) { out.push(f); continue; }
    const s = [0, 1, 2].map((i) => val[f[i]] < 0), n = s.filter(Boolean).length;
    if (n === 0) out.push(f);
    else if (n === 3) out.push([f[0], f[1], f[2], to]);
    else {
      const lone = n === 1 ? s.indexOf(true) : s.indexOf(false), a = f[lone], b = f[(lone + 1) % 3], c = f[(lone + 2) % 3], ab = mid(a, b), ac = mid(a, c);
      const L = n === 1 ? to : f[3], O = n === 1 ? f[3] : to;
      out.push([a, ab, ac, L], [ab, b, c, O], [ab, c, ac, O]);
    }
  }
  F = out;
}
const both = (...fs) => (x, y, z) => Math.max(...fs.map((f) => f(x, y, z)));
const rpoly = (pts, r) => { // rounded polygon: shrink points toward the centroid, then offset
  const f = polySD(pts); const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const g = polySD(pts.map(([x, y]) => { const d = hyp(x - cx, y - cy); const k = (d - r * 1.35) / d; return [cx + (x - cx) * k, cy + (y - cy) * k]; }));
  return (x, y) => g(x, y) - r;
};
const S2 = (poly, r) => { const f = rpoly(poly, r); return (x, y, z) => Math.max(f(z, y), 0.4 - x); };

carve((x) => x, "Drop"); F = F.filter((f) => f[3] !== "Drop"); // keep x >= 0, mirror later
// wells and floor
carve((x, y, z) => Math.max(arch(z, y) - 0.3435, 0.5 - x, y - 0.75), "Dark");
carve((x, y, z) => y - 0.212, "Dark");
// side glass: one black frame, three panes
const DLO = [[0.83, 0.985], [0.35, 1.335], [0.16, 1.398], [-0.35, 1.424], [-0.95, 1.405], [-1.3, 1.352], [-1.47, 1.1], [-1.4, 1.03]];
carve(S2(DLO, 0.02), "Trim");
carve(S2([[0.72, 1.005], [0.31, 1.315], [0.13, 1.372], [-0.31, 1.395], [-0.31, 1.005]], 0.022), "Glass", ["Trim"]);
carve(S2([[-0.39, 1.007], [-0.39, 1.395], [-0.9, 1.38], [-1.02, 1.36], [-1.09, 1.03]], 0.022), "Glass", ["Trim"]);
carve(S2([[-1.16, 1.06], [-1.085, 1.345], [-1.26, 1.322], [-1.41, 1.12]], 0.022), "Glass", ["Trim"]);
// windscreen and rear glass, with black borders
const screen = (z0, z1, inset) => (x, y, z) => Math.max(z0 - z, z - z1, x - (width(z, y) - inset), 0.95 - y);
const rearScreen = (y0, y1, inset) => (x, y, z) => Math.max(z + 1.5, y0 - y, y - y1, x - (width(z, y) - inset - 0.35 * Math.max(0, y0 + 0.09 - y)));
carve(screen(0.235, 0.915, 0.062), "Trim");
carve(screen(0.262, 0.87, 0.082), "Glass", ["Trim"]);
carve(rearScreen(1.005, 1.352, 0.088), "Trim");
carve(rearScreen(1.035, 1.33, 0.112), "Glass", ["Trim"]);
// front: lamps, slim grille, lower intake, fogs
const front = (z0) => (x, y, z) => z0 - z;
const F2 = (poly, r) => { const f = rpoly(poly, r); return (x, y) => f(x, y); };
const HEAD = [[0.43, 0.66], [0.5, 0.742], [0.66, 0.79], [0.9, 0.822], [0.9, 0.7], [0.72, 0.645], [0.5, 0.635]];
carve(both(F2(HEAD, 0.03), front(1.47)), "Trim");
carve(both(lampF, front(1.49)), "Lens", ["Trim"]);
carve(both((x) => 0.765 - x, front(1.4)), "Amber", ["Lens"]);
carve(both(grilleF, front(1.5)), "Dark");
carve(both(intakeF, front(1.5)), "Dark");
carve(both((x, y) => hyp(x - 0.655, (y - 0.345) * 1) - 0.062, front(1.4)), "Trim");
// rear: upright lamps, plate recess, lower valance
const TAIL = [[0.575, 0.74], [0.6, 0.97], [0.64, 1.055], [0.9, 1.055], [0.9, 0.74]];
const back = (z0) => (x, y, z) => z - z0;
carve(both(F2(TAIL, 0.035), back(-1.63)), "Trim");
carve(both(F2([[0.588, 0.752], [0.612, 0.965], [0.65, 1.043], [0.9, 1.043], [0.9, 0.752]], 0.03), back(-1.645)), "Tail", ["Trim"]);
carve(both(F2([[0.5, 0.845], [0.5, 0.885], [0.95, 0.885], [0.95, 0.845]], 0.004), back(-1.63)), "Lens", ["Tail"]);
carve(both(F2([[-0.6, 0.7], [-0.6, 0.83], [0.29, 0.83], [0.31, 0.7]], 0.015), back(-1.5)), "Trim");
carve(both((x, y) => y - 0.33, back(-1.5), (x) => x - 0.62), "Trim");
// black rubbing strip on the doors
carve(S2([[0.74, 0.5], [0.74, 0.545], [-0.83, 0.545], [-0.83, 0.5]], 0.008), "Trim");
// panel gaps, 5 mm
const gapLine = (d, when, t = 0.0026) => {
  carve((x, y, z) => Math.max(d(x, y, z) - t, when(x, y, z)), "G1"); // everything up to +t
  carve((x, y, z) => Math.max(d(x, y, z) + t, when(x, y, z)), "Paint", ["G1"]); // give back below -t
  F = F.map((f) => f[3] === "G1" ? [f[0], f[1], f[2], "Gap"] : f);
};
const doorF = rpoly([[0.87, 0.97], [0.87, 0.72], [0.8, 0.3], [-0.35, 0.3], [-0.35, 1.05], [-0.35, 1.2], [0.5, 1.2]], 0.03);
const doorR = rpoly([[-0.35, 1.2], [-0.35, 0.3], [-0.86, 0.3], [-1.03, 0.66], [-1.12, 0.9], [-1.14, 1.2]], 0.03);
const sideOnly = (y1) => (x, y, z) => Math.max(0.5 - x, y - y1, side(z, y) + 0.03);
gapLine((x, y, z) => doorF(z, y), sideOnly(0.985));
gapLine((x, y, z) => doorR(z, y), sideOnly(1.02));
gapLine((x, y, z) => x - (0.735 - 0.12 * sstep(1.3, 1.8, z)), (x, y, z) => Math.max(0.93 - z, z - 1.83, 0.76 - y)); // bonnet sides
gapLine((x, y, z) => hyp(0, z - (1.835 - 0.28 * x * x)), (x, y, z) => Math.max(x - 0.62, 0.7 - y, 1.6 - z));
gapLine((x, y, z) => x - (0.655 - 0.0 * y), (x, y, z) => Math.max(z + 1.6, 1.06 - y, y - 1.36)); // hatch sides, upper
gapLine((x, y, z) => y - 0.575, (x, y, z) => Math.max(z + 1.55, x - 0.66)); // hatch bottom
gapLine((x, y, z) => x - 0.56, (x, y, z) => Math.max(z + 1.6, 0.575 - y, y - 0.74));
gapLine((x, y, z) => hyp(z + 0.98, y - 0.79) - 0.062, (x, y, z) => Math.max(0.5 - x, -x)); // fuel flap
gapLine((x, y) => y - 0.62, (x, y, z) => Math.max(1.28 - z, 0.43 - x)); // front bumper to wing
gapLine((x, y) => y - 0.655, (x, y, z) => Math.max(z + 1.36, 0.58 - x)); // rear bumper to side
console.log("carved", P.length, F.length);

// ---- simplify each material on its own with locked borders, then mirror
const doc = new Document();
const buf = doc.createBuffer();
const scene = doc.createScene("hatch");
const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const MAT = { Paint: ["#b7c0c6", 0.2, 0.35], Glass: ["#0a0f13", 0, 0.05], Trim: ["#101417", 0, 0.5], Dark: ["#08090a", 0, 0.95], Gap: ["#050607", 0, 0.9], Lens: ["#77838c", 0.9, 0.2], Bulb: ["#fff6e2", 0, 0.2], Amber: ["#d8780f", 0.1, 0.2], Chrome: ["#dfe5e9", 1, 0.14], Tail: ["#a8120c", 0, 0.16], Tire: ["#0f1113", 0, 0.85], Rim: ["#c9d0d5", 0.85, 0.28], RimDark: ["#23282c", 0.4, 0.5] };
const mats = {};
const mat = (n) => (mats[n] ??= doc.createMaterial(n).setBaseColorFactor([...lin(MAT[n][0]), 1]).setMetallicFactor(MAT[n][1]).setRoughnessFactor(MAT[n][2]));
const prim = (name, pos, nor, idx) => doc.createPrimitive().setMaterial(mat(name))
  .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(new Float32Array(pos)).setBuffer(buf))
  .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(new Float32Array(nor)).setBuffer(buf))
  .setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(idx)).setBuffer(buf));
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const bodyMesh = doc.createMesh("Body");
scene.addChild(doc.createNode("Body").setMesh(bodyMesh));
let total = 0;
for (const name of new Set(F.map((f) => f[3]))) {
  const map = new Map(), pos = [], nor = [], idx = [];
  for (const f of F) if (f[3] === name) {
    const A = P[f[0]], B = P[f[1]], C = P[f[2]];
    const u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]);
    if (hyp(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) < 1e-9) continue;
    for (let i = 0; i < 3; i++) { const v = f[i]; if (!map.has(v)) { map.set(v, map.size); pos.push(...P[v]); nor.push(...grad(...P[v]).slice(0, 3)); } idx.push(map.get(v)); }
  }
  if (!idx.length) continue;
  const [si] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), new Float32Array(pos), 3, new Float32Array(nor), 3, [0.35, 0.35, 0.35], null, Math.floor(idx.length / 3 * 0.12) * 3, 0.0007, ["LockBorder"]);
  const pn = [...pos], nn = [...nor], off = pos.length / 3, all = [...si];
  for (let i = 0; i < off; i++) { pn.push(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nn.push(-nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); }
  for (let i = 0; i < si.length; i += 3) all.push(si[i] + off, si[i + 2] + off, si[i + 1] + off);
  // compact
  const m2 = new Map(), p2 = [], n2 = [], i2 = [];
  for (const v of all) { if (!m2.has(v)) { m2.set(v, m2.size); p2.push(pn[v * 3], pn[v * 3 + 1], pn[v * 3 + 2]); n2.push(nn[v * 3], nn[v * 3 + 1], nn[v * 3 + 2]); } i2.push(m2.get(v)); }
  console.log(name, idx.length / 3, "->", si.length / 3);
  total += i2.length / 3;
  bodyMesh.addPrimitive(prim(name, p2, n2, i2));
}

// ---- parts made from primitives
function add(mesh, name, geo, m4) {
  const g = geo; if (m4) g.applyMatrix4(m4); if (!g.attributes.normal) g.computeVertexNormals();
  const idx = g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()];
  if (m4 && m4.determinant() < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  total += idx.length / 3;
  mesh.addPrimitive(prim(name, [...g.attributes.position.array], [...g.attributes.normal.array], idx));
}
const M = (p, r = [0, 0, 0], s = [1, 1, 1]) => new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s));
const superball = (n = 3) => { const g = new T.SphereGeometry(1, 28, 18), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const v = [a.getX(i), a.getY(i), a.getZ(i)], l = (Math.abs(v[0]) ** n + Math.abs(v[1]) ** n + Math.abs(v[2]) ** n) ** (1 / n); a.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } g.computeVertexNormals(); return g; };
const extras = doc.createMesh("Extras");
scene.addChild(doc.createNode("Extras").setMesh(extras));
for (const s of [1, -1]) {
  add(extras, "Paint", superball(3), M([s * 0.895, 1.045, 0.63], [0, s * 0.16, 0], [0.098, 0.066, 0.05]));
  add(extras, "Trim", superball(3.4), M([s * 0.898, 1.045, 0.603], [0, s * 0.16, 0], [0.086, 0.055, 0.032]));
  add(extras, "Trim", superball(2.6), M([s * 0.8, 1.005, 0.65], [0, 0, s * 0.3], [0.06, 0.018, 0.03]));
  for (const [z, y] of [[-0.22, 0.8], [-0.93, 0.815]]) add(extras, "Paint", superball(2.6), M([s * (width(z, y) + 0.012), y, z], [0, 0, 0], [0.016, 0.015, 0.085]));
}
// nose: slats, chrome bars, projector lamps, fogs, all hung from the unpressed skin
const skin = (x0, y) => { const x = Math.abs(x0); let a = 1.3, b = 2.1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (body(x, y, m, side, false) < 0) a = m; else b = m; } return a; };
const bar = (name, pts, r, back, seg = 26) => add(extras, name, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, skin(x, y) - back))), seg, r, 6));
const across = (w, y, n = 9) => Array.from({ length: n }, (_, i) => [-w + (2 * w * i) / (n - 1), y]);
for (const [y, w] of [[0.642, 0.365], [0.6585, 0.372], [0.675, 0.379], [0.6915, 0.384]]) bar("RimDark", across(w, y), 0.0042, 0.012);
bar("Chrome", across(0.352, 0.7185), 0.0075, 0.002);
for (const [y, w] of [[0.285, 0.475], [0.3125, 0.46], [0.34, 0.445], [0.3675, 0.43]]) bar("RimDark", across(w, y), 0.005, 0.014);
bar("Trim", across(0.66, 0.232, 13), 0.013, 0.0, 34); // lower lip
const lampAt = (x, y, r, back, turn) => {
  const p = [x, y, skin(Math.abs(x), y) - back], rot = [0, Math.sign(x) * turn, 0];
  add(extras, "Chrome", new T.TorusGeometry(r, r * 0.13, 8, 30), M(p, rot));
  add(extras, "Bulb", new T.SphereGeometry(r * 0.9, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.45), M(p, rot));
};
for (const s of [1, -1]) {
  lampAt(s * 0.632, 0.718, 0.04, 0.02, 0.2);
  lampAt(s * 0.53, 0.692, 0.025, 0.016, 0.12);
  lampAt(s * 0.655, 0.345, 0.034, 0.018, 0.15);
  bar("Bulb", [[0.5, 0.661], [0.56, 0.663], [0.64, 0.668], [0.71, 0.679], [0.755, 0.695]].map(([x, y]) => [s * x, y]), 0.0035, 0.008, 18); // running light
}
// exhaust, wipers
add(extras, "RimDark", new T.CylinderGeometry(0.022, 0.022, 0.12, 14), M([0.45, 0.225, -1.9], [Math.PI / 2, 0, 0]));
for (const x of [0.05, -0.5]) add(extras, "Trim", new T.BoxGeometry(0.5, 0.008, 0.012), M([x + 0.22, 1.035, 0.905 - 0.02], [0.6, 0, 0.07]));

// ---- wheels: 14 inch, five twin spokes
const tyre = [[0.188, 0.07], [0.2, 0.086], [0.235, 0.095], [0.272, 0.094], [0.2735, 0.0965], [0.277, 0.0935], [0.292, 0.085], [0.3005, 0.067], [0.3015, 0.05], [0.294, 0.048], [0.294, 0.041], [0.302, 0.039], [0.302, 0.006], [0.294, 0.004], [0.294, -0.004], [0.302, -0.006], [0.302, -0.039], [0.294, -0.041], [0.294, -0.048], [0.3015, -0.05], [0.292, -0.083], [0.26, -0.094], [0.2, -0.086], [0.188, -0.07]];
const barrel = [[0.192, 0.076], [0.189, 0.083], [0.183, 0.082], [0.176, 0.07], [0.172, 0.03], [0.168, -0.07]];
const lathe = (pts, n) => { const g = new T.LatheGeometry(pts.map(([r, x]) => new T.Vector2(r, x)), n); return g; };
const toX = (s) => new T.Matrix4().makeRotationZ(-Math.PI / 2 * s);
for (const [name, sx, z] of [["FL", 1, AXF], ["FR", -1, AXF], ["RL", 1, AXR], ["RR", -1, AXR]]) {
  const mesh = doc.createMesh("Wheel_" + name);
  scene.addChild(doc.createNode("Wheel_" + name).setMesh(mesh).setTranslation([sx * 0.722, WR, z]));
  const put = (n, g) => { // lathe axis is y; turn it to +-x, outside face outward
    add(mesh, n, g, toX(sx));
  };
  const flip = (g) => { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.computeVertexNormals(); return g; };
  const tread = lathe(tyre, 84); // shoulder blocks: every other step of the outer ring sits lower
  { const a = tread.attributes.position; for (let i = 0; i < a.count; i++) { const r = hyp(a.getX(i), a.getZ(i)), y = a.getY(i); if (y > 0.06 && r > 0.285 && Math.floor(i / tyre.length) % 2) { const k = (r - 0.0065) / r; a.setX(i, a.getX(i) * k); a.setZ(i, a.getZ(i) * k); } } }
  put("Tire", flip(tread));
  put("Chrome", new T.RingGeometry(0.06, 0.128, 40).rotateX(-Math.PI / 2).translate(0, 0.026, 0)); // brake disc
  put("RimDark", new T.BoxGeometry(0.05, 0.03, 0.095).translate(0.112, 0.036, 0)); // caliper
  for (let k = 0; k < 5; k++) put("RimDark", new T.CylinderGeometry(0.0055, 0.0055, 0.012, 8).translate(0.036, 0.064, 0).rotateY(((k + 0.5) / 5) * Math.PI * 2));
  put("Rim", flip(lathe(barrel, 56)));
  put("RimDark", new T.CircleGeometry(0.175, 40).rotateX(-Math.PI / 2).translate(0, 0.02, 0));
  put("Rim", flip(lathe([[0.0, 0.066], [0.03, 0.066], [0.046, 0.06], [0.05, 0.045], [0.05, 0.02]].reverse(), 30)).clone());
  for (let k = 0; k < 5; k++) for (const o of [-1, 1]) {
    const sh = new T.Shape(); const w0 = 0.0135, w1 = 0.0115, c0 = 0.018 * o, c1 = 0.04 * o;
    sh.moveTo(0.035, c0 - w0); sh.lineTo(0.182, c1 - w1); sh.lineTo(0.182, c1 + w1); sh.lineTo(0.035, c0 + w0); sh.closePath();
    const g = new T.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2).translate(0, 0.04, 0);
    const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const r = hyp(a.getX(i), a.getZ(i)); a.setY(i, a.getY(i) - 0.004 + 0.14 * (r / 0.18) ** 2 * 0.06); }
    g.computeVertexNormals(); g.rotateY((k / 5) * Math.PI * 2);
    put("Rim", g);
  }
}
console.log("triangles", total);
// one primitive per material and mesh
import("@gltf-transform/functions").then(async ({ join, dedup, weld, prune }) => {
  for (const m of doc.getRoot().listMeshes()) {
    const by = new Map();
    for (const p of m.listPrimitives()) { const k = p.getMaterial(); by.set(k, [...(by.get(k) ?? []), p]); }
    for (const [k, ps] of by) if (ps.length > 1) {
      const pos = [], nor = [], idx = []; for (const p of ps) { const o = pos.length / 3; for (const v of p.getAttribute("POSITION").getArray()) pos.push(v); for (const v of p.getAttribute("NORMAL").getArray()) nor.push(v); for (const i of p.getIndices().getArray()) idx.push(i + o); p.dispose(); }
      m.addPrimitive(prim(k.getName(), pos, nor, idx));
    }
  }
  await doc.transform(weld(), dedup(), prune(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 12 }), meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 14, quantizeNormal: 12 }));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  const bytes = await io.writeBinary(doc);
  (await import("node:fs")).writeFileSync(process.argv[2] ?? "hatch.glb", bytes);
  console.log("bytes", bytes.length);
});
