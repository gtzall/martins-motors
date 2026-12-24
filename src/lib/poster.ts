import { isPale, paintHex } from "./paint";
import { carName, isIllustrative, type Vehicle } from "./vehicle";

const [W, H] = [1200, 630];
const FLOOR = 566;
const FONT = '"Host Grotesk Variable"';

const picture = async (src: string) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};

/** The share image of a car, drawn in the browser: its model name in its own paint, larger than the picture, and the car in front of it. Without a cutout the whole photo stands there as a print, as on the car's own page, and an edited one says so. */
export async function drawPoster(v: Vehicle): Promise<Blob> {
  const src = v.recorte || v.imagens[0];
  const [car] = await Promise.all([src ? picture(src) : null, document.fonts.load(`800 100px ${FONT}`), document.fonts.load(`600 30px ${FONT}`)]);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const g = canvas.getContext("2d")!;
  const paint = paintHex(v.cor);
  const wall = g.createLinearGradient(0, 0, 0, H);
  for (const [at, color] of isPale(v.cor) ? ["#c3c9d2", "#a9b0bc"].entries() : ["#f6f8fa", "#dde1e8"].entries()) wall.addColorStop(at, color);
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);

  const name = v.modelo.trim();
  // A photo stands at the right as a print, whole, and the name takes the paper that is left. A cutout stands in front of the name.
  const k = car && !v.recorte ? Math.min(560 / car.width, 470 / car.height) : 0;
  const [w, h] = k ? [car!.width * k, car!.height * k] : [0, 0];
  const room = k ? W - 40 - w - 40 - 44 : W * 1.07; // wider than the paper, so the first and last letters leave it
  const ink = (size: number) => {
    g.font = `800 ${size}px ${FONT}`;
    g.letterSpacing = `${-size * 0.015}px`;
    return g.measureText(name);
  };
  const size = Math.min((room / ink(100).width) * 100, 640); // short names stop at the height instead
  const box = ink(size);
  const cap = size * 0.7;
  g.fillStyle = paint;
  g.textAlign = k ? "left" : "center";
  // The tail of a p or a g stays above the line of facts at the foot.
  const base = car && !k ? Math.max(cap * 0.96, 90 + cap) : (FLOOR - 40 + cap) / 2;
  g.fillText(name, k ? 40 : W / 2 - size * 0.0075, Math.min(base, H - 66 - box.actualBoundingBoxDescent));

  // In front of a short name the car steps aside, or it would hide a whole letter.
  if (car && !k) g.drawImage(car, W / 2 - (name.length < 5 ? 190 : 390), FLOOR - 780 * 0.75 * (826 / 900), 780, 585);
  else if (car) {
    const [x, y] = [W - 40 - w, FLOOR - 12 - h];
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, 22);
    g.shadowColor = "rgb(17 19 23 / 0.35)";
    g.shadowBlur = 34;
    g.shadowOffsetY = 16;
    g.fill();
    g.clip();
    g.shadowColor = "transparent";
    g.drawImage(car, x, y, w, h);
    g.restore();
  }

  g.font = `600 27px ${FONT}`;
  g.letterSpacing = "-0.3px";
  g.fillStyle = "#111317";
  g.textAlign = "left";
  g.fillText(carName(v) + (!v.recorte && isIllustrative(src) ? ", foto editada" : ""), 40, H - 26, 640);
  g.textAlign = "right";
  g.fillText("MM Martins Multimarcas", W - 40, H - 26);
  return (await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86)))!;
}
