// Cuts the cars out of the shop's own photos and sets them on one studio floor.
// Offline, by hand: each outline below was traced over the photo, then snapped to the nearest edge.
// Only the background goes. The car keeps its pixels, its plate and its marks.
//
//   npm i --prefix <a folder outside the project> sharp
//   node tools/build-cutouts.mjs <that folder>/node_modules/sharp [car ...]
//
// For a new car, any background remover works as a first pass (the first draft of these used
// @imgly/background-removal-node, AGPL: run it outside the project, never add it to package.json).
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const sharp = createRequire(import.meta.url)(process.argv[2]);
const IMAGES = fileURLToPath(new URL("../public/images/", import.meta.url));
const [W, H] = [1200, 900];
const FLOOR = 826; // y of the lowest tyre in every picture
const PRESENCE = 800; // geometric mean of width and height, so a long car and a tall one weigh the same on the page

// path: outline in photo pixels, a third value of 1 marks a sharp corner. size: against the others, as in real life. floor: what touches or shades the ground.
const CARS = {
  "corolla-2009": {
    photo: "corolla-2009-1.jpg", size: 1, turn: 0,
    path: [[150,600],[156,565],[170,545],[195,522],[240,487],[285,459],[320,440],[332,429,1],[335,410],[342,404],[354,406,1],[385,375],[420,341],[460,315],[505,301],[560,287],[620,275],[670,267],[702,265],[720,263],[745,267],[765,280],[780,295],[792,320],[801,346,1],[812,350],[826,357],[830,372],[827,382],[815,392,1],[825,405],[822,435],[819,470],[814,500],[807,520],[795,524],[787,520,1],[770,550],[740,607],[730,647],[727,680],[720,720],[710,755],[692,785],[675,792],[660,790,1],[640,810],[610,835],[570,852],[520,865],[470,871],[450,871],[410,865],[360,849],[310,827],[290,815,1],[268,816,1],[160,793,1],[174,721,1],[157,702],[144,680],[139,655],[141,625]],
    floor: [[190,790],[330,836],[470,872],[600,842],[690,792],[806,524],[600,560]],
  },
  "fox-2012": {
    photo: "fox-2012-3.jpg", size: 0.96, turn: 0,
    path: [[21,468],[25,463],[50,460],[75,461],[79,472],[79,484,1],[91,486,1],[100,452],[113,420],[133,393],[163,360],[185,341],[213,329],[247,321],[297,318],[372,318],[460,319],[538,321],[560,324],[622,327],[697,334],[760,344],[788,354],[802,367],[819,391],[847,435],[872,479],[888,510],[904,541],[911,579],[912,616],[907,647],[919,672],[927,704],[927,741],[919,791],[907,822],[879,862,1],[866,885],[841,901],[807,908,1],[747,935],[660,966],[560,994],[485,1010],[410,1019],[360,1026,1],[335,1066],[307,1084],[285,1080],[263,1054],[241,997],[226,935],[217,885],[213,854,1],[185,819],[147,772],[110,727,1],[80,725],[63,720],[55,690],[50,647],[49,607],[45,587],[46,563],[52,550],[58,517],[72,503],[76,499,1],[33,497],[25,487],[21,477]],
    lines: [[[547,316],[571,258],[582,234]]],
    floor: [[70,722],[290,1080],[350,1062],[480,1016],[845,900],[900,840],[500,760]],
  },
  "freemont-2012": {
    photo: "freemont-2012-2.jpeg", size: 1.04, turn: 19,
    path: [[52,1037],[60,1007],[93,957],[133,903],[193,829,1],[190,790],[192,769],[203,757],[212,758,1],[223,723],[237,677],[257,637],[287,603],[327,570],[373,540],[427,503],[487,470],[533,437],[550,409],[600,397],[627,393],[657,409],[693,423],[723,447],[740,457],[760,477],[777,503],[790,525],[807,550],[827,597],[843,630],[853,670],[847,687],[827,691],[800,683,1],[793,743],[777,810],[770,833,1],[787,903],[803,970],[807,1003],[800,1043],[787,1053],[747,1057],[713,1063],[700,1080],[673,1117],[633,1157],[573,1193],[493,1229],[400,1260],[300,1287],[200,1299],[180,1293],[157,1273],[150,1253,1],[127,1237],[113,1217],[87,1177],[75,1143],[72,1103],[60,1073],[53,1050]],
    floor: [[140,1262],[200,1299],[400,1262],[640,1158],[712,1072],[805,1050],[850,690],[600,800]],
  },
  "spin-2017": {
    photo: "spin-2017-1.jpg", size: 1.02, turn: 0,
    path: [[70,267],[95,261],[145,256],[200,255],[270,259],[330,265],[380,270],[420,279],[450,289],[490,312],[530,339],[560,352],[577,360],[588,372],[630,382],[670,400],[705,422],[733,449],[743,467],[746,490],[746,530],[743,565],[735,600],[727,640],[715,657],[680,672],[630,680],[595,679],[557,669,1],[554,640],[545,628,1],[537,650],[525,677],[500,692],[475,692],[445,677],[415,650],[402,636],[393,612,1],[375,607],[371,589,1],[330,572],[255,542],[195,512],[137,485,1],[136,495],[127,510],[112,512],[95,495],[82,465],[75,445],[62,430],[57,410],[55,375],[53,355],[57,320],[62,290]],
    lines: [[[377,268],[344,222]]],
    floor: [[95,500],[120,512],[400,650],[490,694],[600,684],[725,650],[500,560]],
  },
  "uno-2014": {
    photo: "uno-verde-1.jpg", size: 0.95, turn: 0,
    path: [[44,200],[46,187],[70,177],[105,167],[145,164],[175,166],[195,175],[212,190,1],[220,186],[255,181],[300,179],[340,179],[375,185],[405,199],[445,220],[485,247],[520,280],[535,291],[560,295],[600,301],[645,312],[685,327],[720,345],[738,365],[745,390],[746,430],[746,480],[742,528],[734,549],[722,571],[708,590],[694,608],[684,622],[660,642],[620,659],[580,661],[535,655],[500,650],[477,647,1],[470,660],[455,677],[430,684],[400,675],[365,650],[335,605],[320,565],[309,556,1],[270,535],[210,505],[150,472],[112,449,1],[102,470],[92,475],[80,470],[62,445],[52,415],[49,398,1],[42,400],[34,378],[31,345],[35,335],[33,300],[29,250],[32,215],[42,201]],
    lines: [[[326,181],[265,106]]],
    floor: [[75,466],[98,476],[330,620],[430,685],[500,668],[640,655],[715,600],[400,540]],
  },
};

/** Catmull-Rom through the traced points, broken at the corners, one point every 2 px. */
function outline(path) {
  const n = path.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const [p1, p2] = [path[i], path[(i + 1) % n]];
    const p0 = p1[2] ? p1 : path[(i - 1 + n) % n];
    const p3 = p2[2] ? p2 : path[(i + 2) % n];
    const steps = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3)));
    }
  }
  return out;
}

/** Moves every point along its normal, up to `reach` px, to the strongest edge its neighbours agree on. */
function snap(points, lum, w, h, reach = 6) {
  const at = (x, y) => lum[Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))];
  const n = points.length;
  const normals = points.map((_, i) => {
    const [a, b] = [points[(i - 2 + n) % n], points[(i + 2) % n]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / d, -(b[0] - a[0]) / d];
  });
  const size = reach * 2 + 1;
  const cost = points.map(([x, y], i) => Array.from({ length: size }, (_, j) => {
    const o = j - reach;
    const g = Math.abs(at(x + normals[i][0] * (o + 1.5), y + normals[i][1] * (o + 1.5)) - at(x + normals[i][0] * (o - 1.5), y + normals[i][1] * (o - 1.5)));
    return -Math.min(g, 60) + Math.abs(o) * 2.2;
  }));
  const sum = [cost[0]];
  const from = [];
  for (let i = 1; i < n; i++) {
    from[i] = [];
    sum[i] = cost[i].map((c, j) => {
      let best = Infinity;
      for (let k = Math.max(0, j - 1); k <= Math.min(size - 1, j + 1); k++) {
        const v = sum[i - 1][k] + Math.abs(k - j) * 9;
        if (v < best) [best, from[i][j]] = [v, k];
      }
      return best + c;
    });
  }
  let j = sum[n - 1].indexOf(Math.min(...sum[n - 1]));
  const offset = [];
  for (let i = n - 1; i >= 0; i--) {
    offset[i] = j - reach;
    j = i ? from[i][j] : j;
  }
  // A short average takes the pixel steps out of the line; one pixel inwards leaves the old background behind.
  return points.map(([x, y], i) => {
    let o = 0;
    for (let k = -3; k <= 3; k++) o += offset[(i + k + n) % n] / 7;
    return [x + normals[i][0] * (o - 0.9), y + normals[i][1] * (o - 0.9)];
  });
}

const d = (points) => `M${points.map((p) => p.map((v) => v.toFixed(2)).join(" ")).join("L")}Z`;
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);

/** Edge pixels are part background: they take the colour of the car just inside them. */
function clean(rgb, mask, w, h) {
  for (let pass = 0; pass < 4; pass++) {
    const known = mask.map((a) => (a > 250 ? 1 : 0));
    if (pass) for (const i of clean.done) known[i] = 1;
    else clean.done = new Set();
    const next = [];
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (known[i] || !mask[i]) continue;
        const c = [0, 0, 0];
        let n = 0;
        for (const o of [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1]) if (known[i + o]) { n++; for (let k = 0; k < 3; k++) c[k] += rgb[(i + o) * 3 + k]; }
        if (n) next.push([i, c.map((v) => v / n)]);
      }
    for (const [i, c] of next) { clean.done.add(i); for (let k = 0; k < 3; k++) rgb[i * 3 + k] = c[k]; }
  }
}

const wanted = process.argv.slice(3);
for (const [name, car] of Object.entries(CARS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const photo = sharp(IMAGES + car.photo);
  const { data: rgb, info } = await photo.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const lum = await photo.clone().greyscale().blur(0.8).raw().toBuffer();
  const edge = snap(outline(car.path), lum, w, h);
  const lines = (car.lines ?? []).map((l) => `<path d="M${l.join("L")}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`).join("");
  const mask = await sharp(svg(w, h, `<path d="${d(edge)}" fill="#fff"/>`)).extractChannel(3).blur(0.6).raw().toBuffer();
  clean(rgb, mask, w, h);
  const antenna = lines && (await sharp(svg(w, h, lines)).extractChannel(3).raw().toBuffer());
  if (antenna) for (let i = 0; i < mask.length; i++) if (antenna[i] > mask[i]) { mask[i] = antenna[i] * 0.8; rgb.fill(38, i * 3, i * 3 + 3); }
  const whole = await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).joinChannel(mask, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();

  // Turned level, then scaled so every car has the same presence, tyres on the same line.
  const turned = await sharp(whole).rotate(car.turn, { background: "#0000" }).png().toBuffer({ resolveWithObject: true });
  const trimmed = await sharp(turned.data).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  const k = (PRESENCE * car.size) / Math.sqrt(trimmed.info.width * trimmed.info.height);
  const size = [Math.round(trimmed.info.width * k), Math.round(trimmed.info.height * k)];
  const left = Math.round((W - size[0]) / 2);
  const top = FLOOR - size[1];
  const body = await sharp(trimmed.data).resize(...size, { kernel: "lanczos3" }).sharpen({ sigma: 0.7, m1: 0.4, m2: 1.2 }).png().toBuffer();

  // The same light for all: soft and from above, so the shadow sits under the car, tight at the tyres and wide around them.
  const a = (car.turn * Math.PI) / 180;
  const ground = car.floor.map(([x, y]) => {
    const [cx, cy] = [x - w / 2, y - h / 2];
    const tx = cx * Math.cos(a) - cy * Math.sin(a) + turned.info.width / 2 + trimmed.info.trimOffsetLeft;
    const ty = cx * Math.sin(a) + cy * Math.cos(a) + turned.info.height / 2 + trimmed.info.trimOffsetTop;
    return [tx * k + left, ty * k + top];
  });
  const shade = async (blur, alpha, dy) => sharp(svg(W, H, `<path d="${d(ground.map(([x, y]) => [x, y + dy]))}" fill="#0c0f16" fill-opacity="${alpha}" stroke="#0c0f16" stroke-opacity="${alpha}" stroke-width="10" stroke-linejoin="round"/>`)).blur(blur).png().toBuffer();
  const picture = await sharp({ create: { width: W, height: H, channels: 4, background: "#0000" } })
    .composite([{ input: await shade(34, 0.42, 14) }, { input: await shade(9, 0.62, 3) }, { input: body, left, top }])
    .png()
    .toBuffer();
  for (const width of [W, 640, 320]) {
    const file = `recorte-${name}${width === W ? "" : `-${width}`}.webp`;
    const { size: bytes } = await sharp(picture).resize(width).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(IMAGES + file);
    console.log(file, `${Math.round(bytes / 1024)} KB`);
  }
}
