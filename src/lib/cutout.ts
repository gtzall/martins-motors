/** Where the visible part of a picture is, and whether anything inside that box is see-through. `data` is RGBA. */
export function opaqueBox(data: ArrayLike<number>, w: number, h: number) {
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > 40) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  const box = { x: x0, y: y0, w: Math.max(0, x1 - x0 + 1), h: Math.max(0, y1 - y0 + 1), holes: false };
  for (let y = y0; y <= y1 && !box.holes; y++) for (let x = x0; x <= x1; x++) if (data[(y * w + x) * 4 + 3] < 40) { box.holes = true; break; }
  return box;
}
