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

/** The share image of a car, drawn in the browser: its model name in its own paint, larger than the picture, and the car in front of it. An edited photo stays out, and the name stands alone. */
export async function drawPoster(v: Vehicle): Promise<Blob> {
  const src = v.recorte || v.imagens.find((s) => !isIllustrative(s));
  const [car] = await Promise.all([src ? picture(src) : null, document.fonts.load(`800 100px ${FONT}`), document.fonts.load(`600 30px ${FONT}`)]);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const g = canvas.getContext("2d")!;
  const paint = paintHex(v.cor);
  const room = g.createLinearGradient(0, 0, 0, H);
  for (const [at, color] of isPale(v.cor) ? ["#c3c9d2", "#a9b0bc"].entries() : ["#f6f8fa", "#dde1e8"].entries()) room.addColorStop(at, color);
  g.fillStyle = room;
  g.fillRect(0, 0, W, H);

  // Wider than the paper, so the first and last letters leave it; short names stop at the height instead.
  const name = v.modelo.trim();
  g.font = `800 100px ${FONT}`;
  g.letterSpacing = "-5px";
  const size = Math.min(((W * 1.07) / g.measureText(name).width) * 100, 640);
  g.font = `800 ${size}px ${FONT}`;
  g.letterSpacing = `${-size * 0.05}px`;
  g.textAlign = "center";
  g.fillStyle = paint;
  const cap = size * 0.7;
  g.fillText(name, W / 2 - size * 0.025, car ? Math.max(cap * 0.96, 90 + cap) : (FLOOR - 40 + cap) / 2);

  // In front of a short name the car steps aside, or it would hide a whole letter.
  if (car && v.recorte) g.drawImage(car, W / 2 - (name.length < 5 ? 190 : 390), FLOOR - 780 * 0.75 * (826 / 900), 780, 585);
  else if (car) {
    const k = Math.min(640 / car.width, 440 / car.height);
    const [w, h] = [car.width * k, car.height * k];
    g.save();
    g.beginPath();
    g.roundRect((W - w) / 2, FLOOR - 16 - h, w, h, 22);
    g.shadowColor = "rgb(17 19 23 / 0.35)";
    g.shadowBlur = 34;
    g.shadowOffsetY = 16;
    g.fill();
    g.clip();
    g.shadowColor = "transparent";
    g.drawImage(car, (W - w) / 2, FLOOR - 16 - h, w, h);
    g.restore();
  }

  g.font = `600 27px ${FONT}`;
  g.letterSpacing = "-0.3px";
  g.fillStyle = "#111317";
  g.textAlign = "left";
  g.fillText(carName(v), 40, H - 26, 540);
  g.textAlign = "right";
  g.fillText("MM Martins Multimarcas", W - 40, H - 26);
  return (await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86)))!;
}
