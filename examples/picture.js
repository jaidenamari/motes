// The picture at the head of the README: a grove at night, signed in a corner.
// `node examples/picture.js` writes examples/grove.png.

import { writeFileSync } from 'node:fs';
import { Plate, line } from '../src/index.js';
import { png } from '../src/node.js';
import { grove } from './trees.js';
import { INK } from './grove-inks.js';

// The maker's mark, for a corner: a stone in two pieces with needles through it, the long one passing where
// the pieces part.
const GAPS = [-50, 130].map((deg) => deg * Math.PI / 180);
const NEEDLES = [[-0.95, 1.13, 0.95, -1.13], [-0.55, -0.50, 0.30, 0.62], [0.05, -0.70, 0.62, 0.05]];
function mark(p, mx, my, R) {
  for (let j = -R - 2; j <= R + 2; j++) for (let i = -R - 2; i <= R + 2; i++) {
    const d = Math.hypot(i, j); if (d > R + 1.5) continue;
    const a = Math.atan2(j, i), parted = GAPS.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) <= 0.34);
    p.dot(mx + i, my + j, Math.abs(d - R) <= 0.71 && !parted ? INK.text : INK.deep);
  }
  for (const [x0, y0, x1, y1] of NEEDLES) for (const [x, y] of line(mx + x0 * R, my + y0 * R, mx + x1 * R, my + y1 * R)) p.dot(x, y, INK.gold);
}

// Node has no canvas, so painting only hands back the plate. The glow is a blur on a real canvas and is left off.
Plate.prototype.paint = function (canvas) { canvas.plate = this; return canvas; };
const { plate } = grove({}, { glow: false, over: (p, { W, H }) => mark(p, W - 16, H - 15, 7) }); // 1176 by 420, the size it was planted for
writeFileSync(new URL('./grove.png', import.meta.url), png(plate));
