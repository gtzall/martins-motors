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
// One scale for all: the geometric mean of the picture's width and height grows with the real length of the car.
const SCALE = 720 / 4540; // pixels for each millimetre of car
// Lengths: Corolla XEi 1.8 AT 2009 and Uno Way 2014 at fichacompleta.com.br, Fox 1.0 at autoo.com.br, Freemont 2.4 2012 at autoo.com.br,
// Spin LT 2017 in the maker's own data sheet for that year. Read on 2026-12-22.

// path: outline in photo pixels, a third value of 1 marks a sharp corner. length: the real car, in mm. bleeds: the photo itself cuts the nose, so the car leaves the picture at the right edge, on purpose. floor: what touches or shades the ground.
const CARS = {
  "corolla-2009": {
    photo: "corolla-2009-1.jpg", length: 4540,
    path: [[150,600],[156,565],[170,545],[195,522],[240,487],[285,459],[320,440],[332,429,1],[335,410],[342,404],[354,406,1],[385,375],[420,341],[460,315],[505,301],[560,287],[620,275],[670,267],[702,265],[720,263],[745,267],[765,280],[780,295],[792,320],[801,346,1],[812,350],[826,357],[830,372],[827,382],[815,392,1],[825,405],[822,435],[819,470],[814,500],[807,520],[795,524],[787,520,1],[770,550],[740,607],[730,647],[727,680],[720,720],[710,755],[692,785],[675,792],[660,790,1],[640,810],[610,835],[570,852],[520,865],[470,871],[450,871],[410,865],[360,849],[310,827],[290,815,1],[268,816,1],[160,793,1],[174,721,1],[157,702],[144,680],[139,655],[141,625]],
    floor: [[190,790],[330,836],[470,872],[600,842],[690,792],[806,524],[600,560]],
  },
  "fox-2012": {
    photo: "fox-2012-3.jpg", length: 3823,
    path: [[21,468],[25,463],[50,460],[75,461],[79,472],[79,484,1],[91,486,1],[100,452],[113,420],[133,393],[163,360],[185,341],[213,329],[247,321],[297,318],[372,318],[460,319],[538,321],[560,324],[622,327],[697,334],[760,344],[788,354],[802,367],[819,391],[847,435],[872,479],[888,510],[904,541],[911,579],[912,616],[907,647],[919,672],[927,704],[927,741],[919,791],[907,822],[879,862,1],[866,885],[841,901],[807,908,1],[747,935],[660,966],[560,994],[485,1010],[410,1019],[360,1026,1],[335,1066],[307,1084],[285,1080],[263,1054],[241,997],[226,935],[217,885],[213,854,1],[185,819],[147,772],[110,727,1],[80,725],[63,720],[55,690],[50,647],[49,607],[45,587],[46,563],[52,550],[58,517],[72,503],[76,499,1],[33,497],[25,487],[21,477]],
    floor: [[70,722],[290,1080],[350,1062],[480,1016],[845,900],[900,840],[500,760]],
  },
  "freemont-2012": {
    photo: "freemont-2012-1.jpeg", length: 4888,
    path: [[284,550],[262,564],[248,575],[229,599],[215,623],[203,647],[195,670],[193,684,1],[192,670],[192,655],[188,648],[170,647],[150,648],[142,654],[139,665],[138,680],[143,690],[158,697],[175,701],[187,705,1],[172,727],[150,747],[131,770],[112,794],[96,816],[91,832],[89,844],[85,861],[82,894],[80,923],[78,949],[79,985],[85,1018],[91,1047],[100,1085],[110,1118],[124,1147],[143,1166],[170,1178],[203,1189],[236,1198],[270,1204],[346,1208],[480,1209],[587,1205],[654,1198],[697,1194],[735,1185],[768,1170],[792,1147],[804,1118],[818,1080],[828,1042],[835,1004],[837,956],[837,909],[830,861],[823,837],[816,816],[801,790],[782,756],[758,727],[739,708],[729,692,1],[745,684],[763,679],[780,673],[785,661],[784,637],[777,629],[754,626],[728,629],[721,635],[720,651],[721,670],[719,675,1],[706,647],[689,613],[673,585],[656,561],[640,544],[625,535],[606,531],[597,530,1],[594,522],[587,517],[573,511],[561,515],[555,524],[552,531,1],[480,532],[393,536],[355,536,1],[350,528],[341,520],[329,521],[318,527],[309,536,1],[298,541]],
    extra: [[[343,519],[470,517.5],[557,515.5],[557,522],[470,524.5],[343,526]]], // the roof bar, seen through under it
    floor: [[95,1120],[130,1168],[236,1205],[480,1214],[697,1200],[800,1130],[760,1060],[160,1060]],
  },
  "spin-2017": {
    photo: "spin-2017-1.jpg", length: 4360, bleeds: true,
    path: [[70,267],[95,261],[145,256],[200,255],[270,259],[330,265],[380,270],[420,279],[450,289],[490,312],[530,339],[560,352],[577,360],[588,372],[630,382],[650,386],[675,398],[700,413],[719,429],[734,449],[762,484,1],[762,568,1],[740,594],[734,609],[726,628],[723,646],[715,656],[694,668],[680,672],[630,680],[595,679],[557,669,1],[554,640],[545,628,1],[537,650],[525,677],[500,692],[475,692],[445,677],[415,650],[402,636],[393,612,1],[375,607],[371,589,1],[330,572],[255,542],[195,512],[137,485,1],[136,495],[127,510],[112,512],[95,495],[82,465],[75,445],[62,430],[57,410],[55,375],[53,355],[57,320],[62,290]],
    floor: [[95,500],[120,512],[400,650],[490,694],[600,684],[725,655],[800,560],[800,480],[500,560]],
  },
  "uno-2014": {
    photo: "uno-verde-1.jpg", length: 3770, bleeds: true,
    path: [[44,200],[46,187],[70,177],[105,167],[145,164],[175,166],[195,175],[212,190,1],[220,186],[255,181],[300,179],[340,179],[375,185],[405,199],[445,220],[485,247],[520,280],[535,291],[560,295],[600,301],[645,313],[678,324],[706,336],[725,350],[738,362],[762,392,1],[762,512,1],[738,550],[725,568],[704,590],[690,606],[680,622],[660,642],[620,659],[580,661],[535,655],[500,650],[477,647,1],[470,660],[455,677],[430,684],[400,675],[365,650],[335,605],[320,565],[309,556,1],[270,535],[210,505],[150,472],[112,449,1],[102,470],[92,475],[80,470],[62,445],[52,415],[49,398,1],[42,400],[34,378],[31,345],[35,335],[33,300],[29,250],[32,215],[42,201]],
    floor: [[75,466],[98,476],[330,620],[430,685],[500,668],[640,655],[715,600],[800,540],[800,440],[400,540]],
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
  const mask = await sharp(svg(w, h, `<path d="${[edge, ...(car.extra ?? [])].map(d).join(" ")}" fill="#fff"/>`)).extractChannel(3).blur(0.6).raw().toBuffer();
  clean(rgb, mask, w, h);
  const whole = await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).joinChannel(mask, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();

  // Scaled by the real length, tyres on the same line.
  const trimmed = await sharp(whole).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  const k = (SCALE * car.length) / Math.sqrt(trimmed.info.width * trimmed.info.height);
  const size = [Math.round(trimmed.info.width * k), Math.round(trimmed.info.height * k)];
  const left = car.bleeds ? W - size[0] : Math.round((W - size[0]) / 2);
  const top = FLOOR - size[1];
  const body = await sharp(trimmed.data).resize(...size, { kernel: "lanczos3" }).sharpen({ sigma: 0.7, m1: 0.4, m2: 1.2 }).png().toBuffer();

  // The same light for all: soft and from above, so the shadow sits under the car, tight at the tyres and wide around them.
  const ground = car.floor.map(([x, y]) => [(x + trimmed.info.trimOffsetLeft) * k + left, (y + trimmed.info.trimOffsetTop) * k + top]);
  const shade = async (blur, alpha, dy) => sharp(svg(W, H, `<path d="${d(ground.map(([x, y]) => [x, y + dy]))}" fill="#0c0f16" fill-opacity="${alpha}" stroke="#0c0f16" stroke-opacity="${alpha}" stroke-width="10" stroke-linejoin="round"/>`)).blur(blur).png().toBuffer();
  const picture = await sharp({ create: { width: W, height: H, channels: 4, background: "#0000" } })
    .composite([{ input: await shade(34, 0.42, 14) }, { input: await shade(9, 0.62, 3) }, { input: body, left, top }])
    .png()
    .toBuffer();
  for (const width of [W, 800, 480, 320]) {
    const file = `recorte-${name}${width === W ? "" : `-${width}`}.webp`;
    const { size: bytes } = await sharp(picture).resize(width).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(IMAGES + file);
    console.log(file, `${Math.round(bytes / 1024)} KB`);
  }
}
