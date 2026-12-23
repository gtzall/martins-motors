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
  ["cinza", "#7c858c"],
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

export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function paintHex(cor: string): string {
  const name = fold(cor);
  return PAINTS.find(([key]) => name.includes(key))?.[1] ?? UNKNOWN;
}

/** White and other very light paints need a darker room behind them. */
export const isPale = (cor: string) => [1, 3, 5].reduce((sum, i) => sum + parseInt(paintHex(cor).slice(i, i + 2), 16), 0) > 600;

/** Paints with metal flakes, by hex. */
export const METALLIC = new Set(["Prata", "Cinza", "Grafite"].map(paintHex));

/** The car whose paint stands out most from grey (widest spread between channels); the first one wins a tie. */
export function strongestPaint<T extends { cor: string }>(cars: T[]): T | undefined {
  const spread = (cor: string) => {
    const c = [1, 3, 5].map((i) => parseInt(paintHex(cor).slice(i, i + 2), 16));
    return Math.max(...c) - Math.min(...c);
  };
  return cars.reduce<T | undefined>((best, v) => (best && spread(best.cor) >= spread(v.cor) ? best : v), undefined);
}

export const paintVars = (cor: string) => ({ "--paint": paintHex(cor) }) as CSSProperties;
