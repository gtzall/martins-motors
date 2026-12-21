import type { CSSProperties } from "react";

/** Paint names as dealers write them, with a swatch close to the real cars in the photos. */
const PAINTS: [key: string, hex: string][] = [
  ["verde limao", "#a6c84c"],
  ["azul marinho", "#1b2a4a"],
  ["grafite", "#4b5258"],
  ["chumbo", "#4b5258"],
  ["champagne", "#c9b48f"],
  ["dourado", "#b08d4c"],
  ["preto", "#15181b"],
  ["branco", "#f1f4f5"],
  ["prata", "#8f979d"],
  ["cinza", "#6d767d"],
  ["vermelho", "#b5171d"],
  ["vinho", "#651526"],
  ["azul", "#1f55a8"],
  ["verde", "#1f6b43"],
  ["amarelo", "#f2c11d"],
  ["laranja", "#dd651c"],
  ["marrom", "#5b3e2c"],
  ["bege", "#cbbd9f"],
];

export const PAINT_NAMES = ["Branco", "Preto", "Prata", "Cinza", "Grafite", "Vermelho", "Vinho", "Azul", "Azul marinho", "Verde", "Verde limão", "Amarelo", "Laranja", "Marrom", "Bege", "Dourado"];

const UNKNOWN = "#8f9aa2";
export const INK = "#12171c";
export const LIGHT = "#f3f7f9";
const ASPHALT = "#34404a";

export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function paintHex(cor: string): string {
  const name = fold(cor);
  return PAINTS.find(([key]) => name.includes(key))?.[1] ?? UNKNOWN;
}

/** Paints with metal flakes, by hex. */
export const METALLIC = new Set(["Prata", "Cinza", "Grafite"].map(paintHex));

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const hexOf = (c: RGB) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return hexOf(x.map((v, i) => v + (y[i] - v) * t) as RGB);
};

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colours. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Page colours derived from one paint. The ground is darkened until light text reads at 7:1 or better. */
export function paintTheme(cor: string) {
  const paint = paintHex(cor);
  const onPaint = contrast(INK, paint) >= contrast(LIGHT, paint) ? INK : LIGHT;
  let ground = mix(ASPHALT, paint, 0.3);
  while (contrast(LIGHT, ground) < 7.5) ground = mix(ground, "#0a0f14", 0.06);
  return { paint, onPaint, ground };
}

/** The car whose paint stands out most from the asphalt (widest spread between channels); the first one wins a tie. */
export function strongestPaint<T extends { cor: string }>(cars: T[]): T | undefined {
  const spread = (cor: string) => {
    const c = [1, 3, 5].map((i) => parseInt(paintHex(cor).slice(i, i + 2), 16));
    return Math.max(...c) - Math.min(...c);
  };
  return cars.reduce<T | undefined>((best, v) => (best && spread(best.cor) >= spread(v.cor) ? best : v), undefined);
}

export function paintVars(cor: string): CSSProperties {
  const t = paintTheme(cor);
  return { "--paint": t.paint, "--on-paint": t.onPaint, "--ground": t.ground } as CSSProperties;
}
