// Shapes as signed distances: a shape is a function of a place that is negative inside, zero on the
// edge and positive outside. Drawn at the real dot size, a dot is in when its centre is, so an edge is
// decided for each size and a small picture is a small drawing, never a large one shrunk.
//
// For shapes joined or cut the number is a bound on the distance, not always the distance itself;
// its sign is always right.

export const circle = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;

// An ellipse with half-widths rx and ry, turned `rot` degrees.
export function ellipse(cx, cy, rx, ry, rot = 0) {
  const c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180);
  return (x, y) => {
    const dx = x - cx, dy = y - cy;
    const u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry;
    return (Math.hypot(u, v) - 1) * Math.min(rx, ry);
  };
}

export const union = (...shapes) => (x, y) => Math.min(...shapes.map((f) => f(x, y)));
export const inter = (...shapes) => (x, y) => Math.max(...shapes.map((f) => f(x, y)));
export const minus = (a, b) => (x, y) => Math.max(a(x, y), -b(x, y));

// A pointed leaf from one end to the other: where two circles overlap. bulge is half its width over half
// its length, over 0 and up to 1. At 1 the two circles are one and the leaf is round; it cannot be wider.
export function lens(x0, y0, x1, y1, bulge) {
  if (!(bulge > 0 && bulge <= 1)) throw new RangeError(`a bulge over 0 and up to 1, not ${bulge}`);
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const half = Math.hypot(x1 - x0, y1 - y0) / 2;
  const w = bulge * half;
  const r = (half * half + w * w) / (2 * w);
  const nx = -(y1 - y0) / (2 * half), ny = (x1 - x0) / (2 * half);
  const off = r - w;
  return inter(circle(mx + nx * off, my + ny * off, r), circle(mx - nx * off, my - ny * off, r));
}

// The dots of a w by h grid whose centres are inside a shape that is given in a unit square (y down).
export function dotsOf(shape, w, h = w) {
  const out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (shape((x + 0.5) / w, (y + 0.5) / h) <= 0) out.push([x, y]);
  return out;
}
