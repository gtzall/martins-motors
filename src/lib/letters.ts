/** Advance widths of Host Grotesk at 800, in em, so a name can be sized to its place on the server and before the font arrives. */
const WIDTHS: [letters: string, em: number][] = [
  ["ijlI.,' ", 0.25], ["rtfJ", 0.36], ["sz-EFLkcv", 0.53], ["aeohnuxbdpqyBPTZgKRS", 0.6], ["AHDNCUXYGV0123456789", 0.69], ["OQ", 0.78], ["MmWw", 0.93],
];
export const inEms = (text: string) =>
  [...text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")].reduce((sum, c) => sum + (WIDTHS.find(([letters]) => letters.includes(c))?.[1] ?? 0.7), 0);
