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

/** Polygon with real round corners: [x, y, radius]. */
function fillet(pts) {
  const out = [], n = pts.length;
  pts.forEach(([x, y, r = 0.02], i) => {
    if (!r) return void out.push([x, y]); // a cut of no length would divide by zero
    const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n];
    const la = hyp(ax - x, ay - y), lb = hyp(bx - x, by - y), ux = (ax - x) / la, uy = (ay - y) / la, vx = (bx - x) / lb, vy = (by - y) / lb;
    const half = Math.acos(clamp(ux * vx + uy * vy, -1, 1)) / 2, cut = Math.min(r / Math.tan(half), la * 0.48, lb * 0.48);
    for (let k = 0; k <= 8; k++) { const t = k / 8, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; out.push([a * (x + ux * cut) + b * x + c * (x + vx * cut), a * (y + uy * cut) + b * y + c * (y + vy * cut)]); }
  });
  return polySD(out);
}

// ---- body: one smooth skin without holes; every opening is cut out of it afterwards, so its edge is an exact curve
const AXF = 1.26, AXR = -1.25, WR = 0.322, ARCH = 0.366;
const PROFILE = spline([
  [1.84, 0.215], [1.935, 0.27], [1.975, 0.38], [1.985, 0.5], [1.97, 0.62], [1.925, 0.72], [1.83, 0.79], [1.6, 0.852], [1.35, 0.9], [1.12, 0.945],
  [0.96, 1.005], [0.74, 1.135], [0.5, 1.268], [0.28, 1.365], [0.05, 1.42], [-0.25, 1.452], [-0.65, 1.455], [-1.05, 1.432], [-1.38, 1.39], [-1.56, 1.345],
  [-1.63, 1.27], [-1.7, 1.12], [-1.765, 0.98], [-1.81, 0.87], [-1.845, 0.76], [-1.875, 0.64], [-1.89, 0.5], [-1.875, 0.35], [-1.8, 0.24], [-1.6, 0.2], [0, 0.185], [1.5, 0.195],
]);
const side = polySD(PROFILE);
const secW = curve1([[0.17, 0.79], [0.3, 0.832], [0.48, 0.848], [0.66, 0.852], [0.78, 0.848], [0.86, 0.828], [0.93, 0.792], [1.0, 0.758], [1.15, 0.7], [1.3, 0.632], [1.4, 0.572], [1.5, 0.5]]);
const plan = curve1([[-2, 0.88], [-1.75, 0.925], [-1.4, 0.968], [-0.8, 0.995], [0, 1], [0.8, 0.997], [1.3, 0.982], [1.65, 0.935], [1.98, 0.86]]);
const wheelD = (z, y) => Math.min(hyp(z - AXF, y - WR), hyp(z - AXR, y - WR));
const soft = (t, e) => (Math.sqrt(t * t + e * e) + t) / 2;
function width(z, y) {
  let w = secW(y) * plan(z);
  const mid = sstep(1.75, 1.35, z) * sstep(-1.8, -1.4, z), door = sstep(0.95, 0.55, z) * sstep(-0.95, -0.55, z);
  const line = 0.765 - 0.028 * z; // the shoulder line climbs towards the tail
  w += 0.011 * Math.exp(-soft(y - line, 0.006) / 0.045) * Math.exp(-soft(line - y, 0.006) / 0.13) * mid;
  w -= 0.017 * Math.exp(-(((y - 0.53) / 0.1) ** 2)) * door; // hollow in the doors
  w += 0.01 * sstep(0.42, 0.33, y) * door; // sill
  w += 0.024 * Math.exp(-(((wheelD(z, y) - ARCH) / 0.062) ** 2)) * sstep(0.86, 0.6, y); // wings swell round the wheels
  return w;
}
function body(x, y, z, S = side) {
  const ax = Math.abs(x);
  const crown = y > 0.6 ? 0.085 * sstep(0.6, 1.0, y) : 0;
  const bow = z > 0 ? 0.3 * sstep(0.9, 1.9, z) : 0.17 * sstep(-1.2, -1.9, z);
  const a = S(z + Math.sign(z) * bow * x * x, y + crown * x * x);
  const b = ax - width(z, y);
  const r = 0.06 + 0.07 * sstep(1.2, 1.8, Math.abs(z)) + 0.035 * sstep(0.95, 1.35, y);
  const u = Math.max(a + r, 0), v = Math.max(b + r, 0);
  return Math.max(a, b) < -r ? Math.max(a, b) : hyp(u, v) - r;
}
const E = 0.002;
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
const S2 = (f) => (x, y, z) => Math.max(f(z, y), 0.42 - x);
// Round the corners of the car a flat front view tears; the angle round a point inside the car does not.
const turnF = (x, z) => Math.atan2(x, z - 0.9), turnR = (x, z) => Math.atan2(x, -0.9 - z);

// Parts that are not simplified: they carry the exact edges.
const parts = new Map(); // material -> { pos, nor, idx }
const part = (name) => { if (!parts.has(name)) parts.set(name, { pos: [], nor: [], idx: [] }); return parts.get(name); };
const norm = (v) => { const l = hyp(...v) || 1; return v.map((c) => c / l); };
const put = (g, p, n) => { g.pos.push(...p); g.nor.push(...n); return g.pos.length / 3 - 1; };
const triN = (a, b, c) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
const tri = (g, a, b, c) => { const at = (i) => g.pos.slice(i * 3, i * 3 + 3), t = triN(at(a), at(b), at(c)), n = g.nor.slice(a * 3, a * 3 + 3); if (t[0] * n[0] + t[1] * n[1] + t[2] * n[2] < 0) g.idx.push(a, c, b); else g.idx.push(a, b, c); };
/** Edges with a face of `name` on one side only, without the ones on the middle of the car. */
function rim(name) {
  const seen = new Map();
  for (const f of F) if (f[3] === name) for (let i = 0; i < 3; i++) { const a = f[i], b = f[(i + 1) % 3], k = a < b ? a * 4e6 + b : b * 4e6 + a; seen.has(k) ? seen.set(k, null) : seen.set(k, [a, b]); }
  return [...seen.values()].filter((e) => e && !(P[e[0]][0] < 1e-4 && P[e[1]][0] < 1e-4));
}
/** Sweeps a profile along the edge of a hole: steps(p, n) gives [point, normal] pairs. */
function sweep(edges, name, steps) {
  const g = part(name), at = new Map();
  const col = (v) => { if (!at.has(v)) at.set(v, steps(P[v], norm(grad(...P[v]).slice(0, 3))).map(([p, n]) => put(g, p, norm(n)))); return at.get(v); };
  for (const [a, b] of edges) { const A = col(a), B = col(b); for (let i = 0; i + 1 < A.length; i++) { tri(g, A[i], B[i], B[i + 1]); tri(g, A[i], B[i + 1], A[i + 1]); } }
}
/** Turns a region into a box behind the skin: walls that start with a small round edge, and a floor `depth` further in. `cover` keeps the skin itself as a clear lens. */
function pocket(name, depth, wall, floor, cover) {
  const into = (p, k) => { const n = norm(grad(...p).slice(0, 3)); return p.map((v, i) => v - n[i] * k); };
  const c = P.map(() => null); let mid = [0, 0, 0], m = 0;
  const edges = rim(name); for (const [a] of edges) { mid = mid.map((v, i) => v + P[a][i]); m++; } mid = mid.map((v) => v / m);
  sweep(edges, wall, (p, n) => { const inw = norm(mid.map((v, i) => v - p[i])); return [[p, n], [into(p, 0.002).map((v, i) => v + inw[i] * 0.0012), n.map((v, i) => v + inw[i])], [into(p, 0.006).map((v, i) => v + inw[i] * 0.002), inw], [into(p, depth), inw]]; });
  const g = part(floor);
  for (const f of F) if (f[3] === name) { const id = [0, 1, 2].map((i) => (c[f[i]] ??= put(g, into(P[f[i]], depth), norm(grad(...P[f[i]]).slice(0, 3))))); tri(g, ...id); }
  F = cover ? F.map((f) => (f[3] === name ? [f[0], f[1], f[2], cover] : f)) : F.filter((f) => f[3] !== name);
}

carve((x) => x, "Drop"); F = F.filter((f) => f[3] !== "Drop"); // keep x >= 0, mirror later
for (const p of P) if (Math.abs(p[0]) < 1e-3) p[0] = 0;
carve((x, y) => y - 0.215, "Dark");
// wheel arches: an exact circle cut from the skin, folded inwards like sheet metal, then the liner
for (const ax of [AXF, AXR]) {
  carve((x, y, z) => Math.max(hyp(z - ax, y - WR) - ARCH, 0.44 - x), "Hole", ["Paint", "Dark"]);
  const edge = rim("Hole").filter((e) => e.every((v) => P[v][0] > 0.6 && P[v][1] > 0.2));
  const out = (p) => norm([0, p[1] - WR, p[2] - ax]);
  const off = (p, r, x) => { const o = out(p); return [p[0] - x, p[1] - o[1] * r, p[2] - o[2] * r]; };
  const back = (p) => out(p).map((v) => -v);
  sweep(edge, "Paint", (p, n) => { const b = back(p); return [[p, n], [off(p, 0.0025, 0.0008), n.map((v, i) => v + b[i] * 0.5)], [off(p, 0.0055, 0.004), n.map((v, i) => v * 0.6 + b[i])], [off(p, 0.007, 0.011), b], [off(p, 0.007, 0.03), b]]; });
  sweep(edge, "Dark", (p) => { const b = back(p); return [[off(p, 0.007, 0.029), b], [[0.42, ...off(p, 0.007, 0).slice(1)], b]]; });
  F = F.filter((f) => f[3] !== "Hole");
}
// side glass: one black frame, three panes
const frame = fillet([[0.9, 0.972, 0.02], [0.66, 1.125, 0.3], [0.33, 1.3, 0.3], [0.1, 1.362, 0.3], [-0.4, 1.385, 0.5], [-1.0, 1.362, 0.4], [-1.36, 1.29, 0.1], [-1.47, 1.135, 0.05], [-1.36, 1.04, 0.12], [-0.4, 0.99, 0.5]]);
carve(S2(frame), "Trim");
carve(S2(fillet([[0.8, 0.997, 0.025], [0.62, 1.118, 0.3], [0.3, 1.278, 0.3], [0.09, 1.336, 0.3], [-0.29, 1.358, 0.03], [-0.29, 1.012, 0.025]])), "Glass", ["Trim"]);
carve(S2(fillet([[-0.37, 1.014, 0.025], [-0.37, 1.36, 0.03], [-0.8, 1.348, 0.3], [-1.0, 1.332, 0.03], [-1.07, 1.044, 0.03]])), "Glass", ["Trim"]);
carve(S2(fillet([[-1.13, 1.054, 0.025], [-1.065, 1.318, 0.03], [-1.33, 1.264, 0.05], [-1.42, 1.135, 0.04], [-1.34, 1.066, 0.06]])), "Glass", ["Trim"]);
// windscreen and rear glass, with black borders
const screen = (m) => { const f = fillet([[-1, 0.995 + m], [0.735 - m * 1.15, 0.995 + m, 0.05], [0.578 - m * 1.15, 1.352 - m, 0.05], [-1, 1.4 - m]]); return (x, y, z) => Math.max(f(x, y), 0.2 - z); };
carve(screen(0), "Trim");
carve(both(S2((z, y) => frame(z, y) - 0.035), screen(-0.035), (x, y, z) => 0.3 - z), "Trim"); // the pillar between the two frames is black too
carve(screen(0.02), "Glass", ["Trim"]);
const rear = (m) => { const f = fillet([[-1, 0.985 + m], [0.6 - m, 1.0 + m, 0.05], [0.535 - m, 1.3 - m, 0.05], [-1, 1.31 - m]]); return (x, y, z) => Math.max(f(x, y), z + 1.45); };
carve(rear(0), "Trim");
carve(rear(0.022), "Glass", ["Trim"]);
// nose: head lamps that sweep into the wings, a slim grille between them, the lower intake and the fog lamps
const round = (pts, turn, z0) => { const f = fillet(pts); return (x, y, z) => Math.max(f(turn(x, z), y), z0(z)); };
const HEAD = [[0.435, 0.652, 0.02], [0.5, 0.727, 0.03], [0.75, 0.772, 0.2], [1.03, 0.822, 0.012], [0.98, 0.752, 0.05], [0.76, 0.678, 0.15]];
carve(round(HEAD, turnF, (z) => 1.2 - z), "Lamp");
pocket("Lamp", 0.05, "Trim", "Lens", "Cover");
const flat = (pts, z0) => { const f = fillet(pts); return (x, y, z) => Math.max(f(x, y), z0 - z); };
carve(flat([[-0.6, 0.632, 0], [-0.6, 0.7, 0], [0.4, 0.7, 0.018], [0.378, 0.632, 0.022]], 1.5), "Mouth");
pocket("Mouth", 0.045, "Trim", "Dark");
carve(flat([[-0.8, 0.265, 0], [-0.8, 0.41, 0], [0.45, 0.41, 0.03], [0.54, 0.265, 0.03]], 1.5), "Mouth");
pocket("Mouth", 0.05, "Trim", "Dark");
carve(round([[0.6, 0.31, 0.02], [0.63, 0.425, 0.03], [0.8, 0.45, 0.03], [0.8, 0.33, 0.03]], turnF, (z) => 1.4 - z), "Mouth");
pocket("Mouth", 0.035, "Trim", "Dark");
carve(both((x, y) => y - 0.245, (x, y, z) => 1.62 - z), "Trim"); // lower lip
// tail: wrap-round lamps, black valance
carve(round([[0.5, 0.8, 0.03], [0.53, 0.93, 0.03], [0.72, 0.965, 0.05], [1.05, 0.985, 0.02], [0.98, 0.86, 0.04], [0.76, 0.8, 0.05]], turnR, (z) => z + 1.3), "Tail");
carve(round([[0.52, 0.872, 0.006], [0.52, 0.892, 0.006], [1.0, 0.918, 0.006], [1.0, 0.898, 0.006]], turnR, (z) => z + 1.3), "Lens", ["Tail"]);
carve(both(fillet([[-0.7, 0.2, 0], [-0.7, 0.36, 0], [0.5, 0.36, 0.04], [0.6, 0.2, 0.02]]), (x, y, z) => z + 1.5), "Trim");
// panel gaps, 4 mm: the distance must keep its sign on both sides, or the line comes out dashed
const gapLine = (d, when, t = 0.002) => {
  carve((x, y, z) => Math.max(d(x, y, z) - t, when(x, y, z)), "G1");
  carve((x, y, z) => Math.max(d(x, y, z) + t, when(x, y, z)), "Paint", ["G1"]);
  F = F.map((f) => (f[3] === "G1" ? [f[0], f[1], f[2], "Gap"] : f));
};
const flank = (y1) => (x, y, z) => Math.max(0.5 - x, y - y1);
const doorF = fillet([[0.8, 1.2, 0], [0.8, 0.62, 0.1], [0.74, 0.29, 0.05], [-0.33, 0.29, 0.03], [-0.33, 1.2, 0]]);
const doorR = fillet([[-0.33, 1.2, 0], [-0.33, 0.29, 0.03], [-0.8, 0.29, 0.05], [-0.905, 0.56, 0.2], [-1.12, 0.8, 0.1], [-1.13, 1.2, 0]]);
gapLine((x, y, z) => doorF(z, y), flank(1.0));
gapLine((x, y, z) => doorR(z, y), flank(1.06));
const bonnet = fillet([[-1, 0.8, 0], [0.735, 0.8, 0], [0.715, 1.3, 0.4], [0.6, 1.72, 0.12], [0.3, 1.815, 0.5], [-0.3, 1.815, 0.5], [-1, 1.7, 0]]);
gapLine((x, y, z) => bonnet(x, z), (x, y, z) => Math.max(0.97 - z, 0.72 - y));
const hatch = fillet([[-1, 0.6, 0], [0.6, 0.6, 0.06], [0.66, 0.85, 0.2], [0.6, 1.1, 0.3], [0.56, 1.345, 0.05], [-1, 1.36, 0]]);
gapLine((x, y) => hatch(x, y), (x, y, z) => z + 1.5);
gapLine((x, y, z) => z - 1.585, (x, y, z) => Math.max(0.6 - x, y - 0.75, 0.4 - y)); // bumper to wing
gapLine((x, y, z) => z + 1.56, (x, y, z) => Math.max(0.6 - x, y - 0.83, 0.4 - y));
const flap = fillet([[-1.215, 0.83, 0.03], [-1.215, 0.925, 0.03], [-1.315, 0.925, 0.03], [-1.315, 0.83, 0.03]]);
gapLine((x, y, z) => flap(z, y), (x) => 0.5 - x); // fuel flap
console.log("carved", P.length, F.length);

// The inside of the shell, seen through the glass: the same skin 20 mm further in, facing inwards.
{
  const g = part("Cabin"), at = new Map();
  const v = (i) => { if (!at.has(i)) { const n = norm(grad(...P[i]).slice(0, 3)); at.set(i, put(g, P[i].map((c, k) => c - n[k] * 0.02), n.map((c) => -c))); } return at.get(i); };
  for (const f of F) if (f[3] !== "Glass" && f[3] !== "Cover" && f.slice(0, 3).every((i) => P[i][2] < 1.05 && P[i][1] > 0.21)) tri(g, v(f[0]), v(f[1]), v(f[2]));
}
// ---- simplify each material on its own with locked borders, then mirror
const doc = new Document();
const buf = doc.createBuffer();
const scene = doc.createScene("hatch");
const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const MAT = { Paint: ["#b7c0c6", 0.2, 0.35], Glass: ["#0a0f13", 0, 0.05], Cover: ["#ffffff", 0, 0.05], Cabin: ["#4a4f58", 0, 0.9], Seat: ["#4b515b", 0, 0.85], Trim: ["#0d1013", 0, 0.42], Dark: ["#08090a", 0, 0.95], Gap: ["#07080a", 0, 0.9], Lens: ["#8a939c", 0.95, 0.24], Bulb: ["#fff9ee", 0, 0.2], Chrome: ["#dfe5e9", 1, 0.12], Tail: ["#6e0705", 0, 0.12], Tire: ["#111315", 0, 0.85], Rim: ["#c9d0d5", 0.9, 0.24], RimDark: ["#1d2125", 0.5, 0.42] };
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
const LOOSE = { Cabin: [0.03, 0.006], Dark: [0.05, 0.004] }; // [share of triangles, error]
const groups = new Map();
for (const f of F) {
  const [a, b, c, name] = f;
  if (hyp(...triN(P[a], P[b], P[c])) < 1e-9) continue;
  if (!groups.has(name)) groups.set(name, { pos: [], nor: [], idx: [], map: new Map() });
  const g = groups.get(name);
  for (const v of [a, b, c]) { if (!g.map.has(v)) g.map.set(v, put(g, P[v], norm(grad(...P[v]).slice(0, 3)))); g.idx.push(g.map.get(v)); }
}
const mirror = (name, { pos, nor, idx }, share, err) => {
  if (!idx.length) return;
  const [si] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), new Float32Array(pos), 3, new Float32Array(nor), 3, [0.6, 0.6, 0.6], null, Math.floor((idx.length / 3) * share) * 3, err, share < 0.05 ? [] : ["LockBorder"]);
  const off = pos.length / 3, all = [...si], pn = [...pos], nn = [...nor];
  for (let i = 0; i < off; i++) { pn.push(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nn.push(-nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); }
  for (let i = 0; i < si.length; i += 3) all.push(si[i] + off, si[i + 2] + off, si[i + 1] + off);
  const m2 = new Map(), p2 = [], n2 = [], i2 = [];
  for (const v of all) { if (!m2.has(v)) { m2.set(v, m2.size); p2.push(pn[v * 3], pn[v * 3 + 1], pn[v * 3 + 2]); n2.push(nn[v * 3], nn[v * 3 + 1], nn[v * 3 + 2]); } i2.push(m2.get(v)); }
  console.log(name, idx.length / 3, "->", si.length / 3);
  total += i2.length / 3;
  bodyMesh.addPrimitive(prim(name, p2, n2, i2));
};
for (const [name, g] of groups) mirror(name, g, LOOSE[name]?.[0] ?? 0.1, LOOSE[name]?.[1] ?? 0.0004);
for (const [name, g] of parts) mirror(name, g, LOOSE[name]?.[0] ?? 0.3, LOOSE[name]?.[1] ?? 0.0003);

// ---- parts made from primitives
function add(mesh, name, geo, m4) {
  const g = geo; if (m4) g.applyMatrix4(m4); if (!g.attributes.normal) g.computeVertexNormals();
  const idx = g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()];
  if (m4 && m4.determinant() < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  total += idx.length / 3;
  mesh.addPrimitive(prim(name, [...g.attributes.position.array], [...g.attributes.normal.array], idx));
}
const M = (p, r = [0, 0, 0], s = [1, 1, 1]) => new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s));
const superball = (n = 3, across = 20, up = 14) => { const g = new T.SphereGeometry(1, across, up), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const v = [a.getX(i), a.getY(i), a.getZ(i)], l = (Math.abs(v[0]) ** n + Math.abs(v[1]) ** n + Math.abs(v[2]) ** n) ** (1 / n); a.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } g.computeVertexNormals(); return g; };
const extras = doc.createMesh("Extras");
scene.addChild(doc.createNode("Extras").setMesh(extras));
const wellBack = () => { const g = new T.CircleGeometry(ARCH, 40), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, Math.max(a.getY(i), 0.21 - WR)); return g; }; // nothing hangs below the floor
for (const s of [1, -1]) {
  for (const z of [AXF, AXR]) add(extras, "Dark", wellBack(), M([s * 0.43, WR, z], [0, s * Math.PI / 2, 0])); // back of the wheel well
  add(extras, "Paint", superball(2.7), M([s * 0.925, 1.035, 0.665], [0, s * 0.2, s * -0.06], [0.1, 0.066, 0.055]));
  add(extras, "Trim", superball(3.4), M([s * 0.925, 1.035, 0.634], [0, s * 0.2, s * -0.06], [0.086, 0.054, 0.032]));
  add(extras, "Trim", superball(2.6), M([s * 0.82, 0.995, 0.68], [0, 0, s * 0.35], [0.07, 0.016, 0.028]));
  for (const [z, y] of [[-0.2, 0.822], [-0.95, 0.84]]) {
    add(extras, "Gap", superball(2.4), M([s * (width(z, y) - 0.004), y - 0.004, z + 0.015], [0, 0, 0], [0.008, 0.02, 0.06])); // the hollow for the hand
    add(extras, "Paint", superball(2.8), M([s * (width(z, y) + 0.016), y, z], [0, 0, 0], [0.012, 0.012, 0.092]));
  }
  // cabin: a cushion, a back with shoulders and side bolsters, a head rest on two posts
  const soft = (n, bend) => { const g = superball(n, 28, 20), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, ...bend(a.getX(i), a.getY(i), a.getZ(i))); g.computeVertexNormals(); return g; };
  const seat = (x, z, w, headW) => {
    add(extras, "Seat", soft(3, (u, v, q) => [u, v + 0.35 * u * u * sstep(-0.2, 1, v), q]), M([x, 0.56, z + 0.22], [-0.12, 0, 0], [w, 0.085, 0.26]));
    add(extras, "Seat", soft(3, (u, v, q) => [u * (1 - 0.3 * sstep(0.1, 1, v)), v, q + 0.55 * u * u * (1 - sstep(0.4, 1, v))]), M([x, 0.83, z - 0.08], [-0.2, 0, 0], [w, 0.31, 0.07]));
    add(extras, "Seat", soft(2.7, (u, v, q) => [u * (1 - 0.12 * v), v, q + 0.25 * u * u]), M([x, 1.19, z - 0.165], [-0.14, 0, 0], [headW, 0.07, 0.042]));
    for (const o of [-0.045, 0.045]) add(extras, "RimDark", new T.CylinderGeometry(0.006, 0.006, 0.12, 10), M([x + o, 1.11, z - 0.15], [-0.14, 0, 0]));
  };
  seat(s * 0.36, -0.22, 0.235, 0.12);
  seat(s * 0.33, -1.02, 0.31, 0.115);
}
add(extras, "Cabin", superball(5), M([0, 0.86, 0.7], [0, 0, 0], [0.68, 0.13, 0.2]));
add(extras, "Seat", new T.TorusGeometry(0.175, 0.014, 8, 32), M([0.36, 0.93, 0.42], [-0.45, 0, 0]));
add(extras, "Cabin", superball(4), M([0, 1.235, 0.33], [0, 0, 0], [0.11, 0.032, 0.018])); // inner mirror
// nose: hung from the skin, found along a ray from inside the car
const reach = (at, a = 0.3, b = 1.6) => { for (let i = 0; i < 32; i++) { const m = (a + b) / 2; if (body(...at(m)) < 0) a = m; else b = m; } return at(a); };
const skin = (x, y) => reach((m) => [Math.abs(x), y, m], 1.2, 2.2)[2];
const onF = (t, y, back) => reach((m) => [m * Math.sin(t), y, 0.9 + m * Math.cos(t)]).map((v, i) => v - [Math.sin(t), 0, Math.cos(t)][i] * back);
const tube = (name, pts, r, seg) => add(extras, name, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), seg, r, 8));
const across = (w, y, back, n = 11) => Array.from({ length: n }, (_, i) => { const x = -w + (2 * w * i) / (n - 1); return [x, y, skin(x, y) - back]; });
for (const y of [0.65, 0.667, 0.684]) tube("RimDark", across(0.375, y, 0.02), 0.0042, 28);
tube("Chrome", across(0.392, 0.7, 0.003), 0.0042, 34);
for (const [y, w] of [[0.295, 0.5], [0.32, 0.49], [0.345, 0.475], [0.37, 0.465]]) tube("RimDark", across(w, y, 0.022), 0.005, 28);
const lampAt = (t, s, y, r, back) => {
  const p = onF(t, y, back), m = (q) => M([s * p[0], p[1], p[2]], [0, s * t * 0.55, 0], q);
  add(extras, "RimDark", new T.CylinderGeometry(r * 1.32, r * 1.1, 0.03, 36, 1, true).rotateX(Math.PI / 2), m());
  add(extras, "Chrome", new T.TorusGeometry(r * 1.18, r * 0.12, 10, 40), m());
  add(extras, "Bulb", new T.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.5), m());
};
for (const s of [1, -1]) {
  lampAt(0.57, s, 0.703, 0.024, 0.026);
  lampAt(0.68, s, 0.722, 0.026, 0.026);
  tube("Bulb", [[0.8, 0.703], [0.88, 0.73], [0.95, 0.758], [0.99, 0.795]].map(([t, y]) => { const p = onF(t, y, 0.014); return [s * p[0], p[1], p[2]]; }), 0.0042, 20); // running light
  lampAt(0.715, s, 0.385, 0.025, 0.018);
}
// exhaust, wipers
add(extras, "Chrome", new T.CylinderGeometry(0.024, 0.024, 0.1, 20, 1, true), M([0.42, 0.235, -1.83], [Math.PI / 2, 0, 0]));
for (const x of [0.02, -0.56]) tube("Trim", Array.from({ length: 7 }, (_, i) => { const q = x + (0.52 * i) / 6, y = 1.022 + 0.03 * (i / 6); return [q, y, reach((m) => [q, y, m], 0.2, 1.3)[2] + 0.008]; }), 0.0055, 12);

// ---- wheels: 15 inch, five twin spokes
const tyre = new T.SplineCurve([[0.196, 0.076], [0.204, 0.088], [0.23, 0.0965], [0.262, 0.0975], [0.29, 0.092], [0.309, 0.079], [0.318, 0.062], [0.3215, 0.045]].map((p) => new T.Vector2(...p))).getPoints(16).map((p) => [p.x, p.y]);
const tyreFull = [...tyre, [0.314, 0.0445], [0.314, 0.0385], [0.322, 0.038], [0.322, 0.0035], [0.314, 0.003], [0.314, -0.003], [0.322, -0.0035], [0.322, -0.038], [0.314, -0.0385], [0.314, -0.0445], ...tyre.slice().reverse().map(([r, x]) => [r, -x])];
const barrel = [[0.202, 0.078], [0.2015, 0.085], [0.197, 0.0875], [0.191, 0.085], [0.186, 0.074], [0.182, 0.03], [0.178, -0.07]];
const lathe = (pts, n) => new T.LatheGeometry(pts.map(([r, x]) => new T.Vector2(r, x)), n);
const toX = (s) => new T.Matrix4().makeRotationZ((-Math.PI / 2) * s);
for (const [name, sx, z] of [["FL", 1, AXF], ["FR", -1, AXF], ["RL", 1, AXR], ["RR", -1, AXR]]) {
  const mesh = doc.createMesh("Wheel_" + name);
  scene.addChild(doc.createNode("Wheel_" + name).setMesh(mesh).setTranslation([sx * 0.752, WR, z]));
  const fit = (n, g) => add(mesh, n, g, toX(sx)); // the lathe axis is y; the outside face goes outwards
  const flip = (g) => { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.computeVertexNormals(); const n = g.attributes.normal, p = g.attributes.position, c = p.count; for (let i = 0; i < c; i++) for (let j = c - 80; j < c; j++) if (i < 80 && hyp(p.getX(i) - p.getX(j), p.getY(i) - p.getY(j), p.getZ(i) - p.getZ(j)) < 1e-6) { const s = [n.getX(i) + n.getX(j), n.getY(i) + n.getY(j), n.getZ(i) + n.getZ(j)], l = hyp(...s) || 1; n.setXYZ(i, ...s.map((v) => v / l)); n.setXYZ(j, ...s.map((v) => v / l)); } return g; };
  fit("Tire", flip(lathe(tyreFull, 96)));
  fit("Chrome", new T.RingGeometry(0.06, 0.135, 44).rotateX(-Math.PI / 2).translate(0, 0.022, 0)); // brake disc
  fit("RimDark", new T.BoxGeometry(0.05, 0.03, 0.095).translate(0.118, 0.03, 0)); // caliper
  fit("Rim", flip(lathe(barrel, 72)));
  fit("Dark", new T.CircleGeometry(0.185, 44).rotateX(-Math.PI / 2).translate(0, 0.012, 0));
  fit("Rim", flip(lathe([[0.0005, 0.064], [0.026, 0.064], [0.03, 0.0615], [0.056, 0.055], [0.062, 0.046], [0.062, 0.02]].reverse(), 40)));
  for (let k = 0; k < 5; k++) fit("RimDark", new T.CylinderGeometry(0.0062, 0.0062, 0.006, 12).translate(0.043, 0.0595, 0).rotateY(((k + 0.5) / 5) * Math.PI * 2));
  for (let k = 0; k < 5; k++) for (const o of [-1, 1]) {
    const sh = new T.Shape(), w0 = 0.0125, w1 = 0.0095, c0 = 0.022 * o, c1 = 0.047 * o;
    sh.moveTo(0.045, c0 - w0); sh.quadraticCurveTo(0.11, (c0 + c1) / 2 - w1 * 0.8, 0.192, c1 - w1); sh.lineTo(0.192, c1 + w1); sh.quadraticCurveTo(0.11, (c0 + c1) / 2 + w1 * 0.8, 0.045, c0 + w0); sh.closePath();
    const g = new T.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 6 });
    g.rotateX(-Math.PI / 2).translate(0, 0.03, 0);
    const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const r = hyp(a.getX(i), a.getZ(i)); a.setY(i, a.getY(i) + 0.022 * (r / 0.19) ** 2); }
    g.computeVertexNormals(); g.rotateY((k / 5) * Math.PI * 2);
    fit("Rim", g);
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
