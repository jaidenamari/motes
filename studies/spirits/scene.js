// Where the spirits are put to be looked at: a forest floor at night with trunks to go round and behind,
// a bare floor for one seen close, and the still sheets of the study. Everything here gives back a plate,
// so the page can paint it and Node can write it as a PNG.

import { Plate, rng, fbm, clamp, lerp } from '../../src/index.js';
import { INK, GLOW, CORD } from '../../examples/grove-inks.js';
import { backdrop, draw as tree, skeleton, DRESS, MOOD } from '../../examples/trees.js';
import { spirit, step, draw, drops, LOOKS } from './spirit.js';

export const KINDS = Object.keys(LOOKS);

// A forest floor seen from low down. The far trees are part of the picture behind; each nearer tree is kept
// as its own dots, so a spirit can pass behind one and in front of another.
export function forest({ W = 440, H = 210, seed = 4 } = {}) {
  const bg = new Plate(W, H), r = rng(seed * 71 + 3), R = (a, b) => a + (b - a) * r(), g1 = Math.round(H * 0.4), B = DRESS.birch;
  backdrop(bg, W, H, g1, MOOD.night, seed);
  for (let i = 0; i < 9; i++) tree(bg, skeleton(i % 4 === 3 ? 'clump' : 'birch', seed * 100 + i), { x: ((i + R(0.15, 0.85)) / 9) * W, gy: g1 + Math.round(R(0, 4)), K: Math.round(R(64, 96)), ...(i % 5 === 2 ? B.farRose : i % 5 === 4 ? B.farAmber : B.far) });
  bg.layer((x, y) => [INK.phos, 0.16 * clamp(1 - Math.abs(y - (g1 - 14)) / 30) * fbm(x / 60 + 2, y / 8) * 2], 0, g1 - 44, W, g1 + 8); // mist under the far row
  bg.layer(() => [INK.soil, 1], 0, g1 + 5, W, H);
  bg.layer((x, y) => [INK.ground, clamp((y - g1) / (H - g1)) * 0.7 * fbm(x / 30, y / 4) * 2], 0, g1 + 5, W, H);
  for (let i = 0; i < W * 1.6; i++) { // what grows on the floor, taller as it comes nearer
    const y = g1 + 7 + r() * (H - g1 - 7), near = (y - g1) / (H - g1), x = r() * W, hgt = 1 + r() * 5 * near;
    bg.line(x, y, x + (r() - 0.5) * 3 * near, y - hgt, r() < 0.14 ? INK.phos : CORD, 0.85);
  }
  for (let i = 0; i < 26; i++) bg.dot(r() * W, g1 - 20 + r() * (H - g1 + 10), r() < 0.5 ? GLOW : r() < 0.6 ? INK.gold : INK.pink, 0.9); // sparks in the air

  // the trees that stand on the floor: [across, how near, how tall in dots, kind, light]
  const stand = [[0.2, 0.2, 230, 'birch', 'lit'], [0.5, 0.3, 250, 'clump', 'blush'], [0.8, 0.16, 215, 'birch', 'gilt'], [0.34, 0.74, 420, 'birch', 'blush'], [0.92, 0.88, 470, 'birch', 'lit'], [0.66, 0.5, 300, 'young', 'lit']];
  const y0 = g1 + 9, y1 = H - 5, items = [], blocks = [];
  stand.forEach(([fx, near, K, kind, look], i) => {
    const one = new Plate(W, H), sk = skeleton(kind, seed * 300 + i), x = Math.round(fx * W), gy = Math.round(lerp(y0, y1, near));
    tree(one, sk, { x, gy, K, ...B[look], haloR: 0.06 });
    const at = [], inks = [];
    one.c.forEach((ink, j) => { if (ink) { at.push(j); inks.push(ink); } });
    items.push({ y: gy, at: Int32Array.from(at), inks });
    for (const st of sk.stems) if (!st.t0) blocks.push({ x: x + st.tx(0) * K, y: gy, w: st.tw(0.01) * K });
  });
  const world = { x0: 3, x1: W - 4, y0, y1, size: (y) => lerp(1.5, 5.6, clamp((y - y0) / (y1 - y0)) ** 1.2), blocks, drops: [] };
  return { W, H, bg, items, world, plate: new Plate(W, H), spirits: [] };
}

// Spirits set down about a forest's floor, of the looks named, or of every look.
export function people(sc, n, { seed = 1, looks = KINDS } = {}) {
  const r = rng(seed * 131 + 7), w = sc.world;
  sc.spirits = [];
  for (let i = 0; i < n; i++) sc.spirits.push(spirit(w, { seed: seed * 50 + i, x: lerp(w.x0 + 8, w.x1 - 8, r()), y: lerp(w.y0, w.y1, r() ** 0.8), look: looks[Math.floor(r() * looks.length)] }));
  return sc;
}

// The forest a moment later, as a plate: what is behind, then trees and spirits from the farthest forward.
export function frame(sc, dt, t) {
  const p = sc.plate, c = p.c, b = sc.bg.c;
  for (let i = 0; i < c.length; i++) c[i] = b[i];
  sc.world.spirits = sc.spirits; // so each can see the others
  for (const sp of sc.spirits) step(sp, sc.world, dt, t);
  drops(p, sc.world, dt);
  const order = [...sc.items.map((it) => [it.y, it, null]), ...sc.spirits.map((sp) => [sp.y, null, sp])].sort((a, b) => a[0] - b[0]);
  for (const [, it, sp] of order) {
    if (sp) draw(p, sp, t); else for (let k = 0; k < it.at.length; k++) c[it.at[k]] = it.inks[k];
  }
  return p;
}

// A bare floor for looking at one spirit, or a row of them, with nothing in the way.
export function bare(W, H, floorY, size) {
  const bg = new Plate(W, H).fill(INK.deep);
  bg.layer(() => [INK.soil, 1], 0, floorY - Math.round(size * 0.3), W, H);
  bg.layer((x, y) => [INK.ground, 0.5 * fbm(x / 14, y / 3)], 0, floorY - Math.round(size * 0.3), W, H);
  const world = { x0: size * 2.5, x1: W - size * 2.5, y0: floorY, y1: floorY, size: () => size, blocks: [], drops: [] };
  return { W, H, bg, items: [], world, plate: new Plate(W, H), spirits: [] };
}

// Let a spirit settle where it stands, so a still picture of it shows the stalks it would have down.
export function settle(sp, world, seconds = 3) {
  const hold = sp.until; sp.until = 1e9;
  for (let t = 0; t < seconds; t += 1 / 30) step(sp, world, 1 / 30, t);
  sp.until = hold; sp.open = 1; world.drops.length = 0;
  return sp;
}

// Every look at every size, sitting, with eyes or without: one plate. Sizes are the body's radius in dots.
export const SIZES = [1.5, 2, 3, 4, 5.5, 8, 12, 20];
export function looksSheet({ eyes = true, sizes = SIZES } = {}) {
  const pad = 6, cell = (s) => Math.ceil(s * 6.4) + pad, W = sizes.reduce((a, s) => a + cell(s), pad), rowH = Math.ceil(Math.max(...sizes) * 4.4) + pad, H = KINDS.length * rowH + pad;
  const p = new Plate(W, H).fill(INK.deep);
  KINDS.forEach((look, j) => {
    const floorY = (j + 1) * rowH - 4;
    p.layer(() => [INK.soil, 1], 0, floorY - 2, W, floorY + 5);
    let x = pad;
    sizes.forEach((size, i) => {
      const world = { x0: 0, x1: W, y0: floorY, y1: floorY, size: () => size, blocks: [], drops: [] };
      draw(p, settle(spirit(world, { seed: 20 + (i + SIZES.length - sizes.length) * 7 + j, x: x + cell(size) / 2, y: floorY, look, eyes }), world), 0);
      x += cell(size);
    });
  });
  return p;
}

// One spirit crossing a bare floor, as `n` pictures one under another, `every` seconds apart: how it gets about.
export function strip({ look = 'coal', size = 12, n = 6, every = 0.5, seed = 5 } = {}) {
  const W = Math.round(size * 11), rowH = Math.round(size * 4.6), sc = bare(W, rowH, rowH - Math.round(size * 0.6), size), out = new Plate(W, rowH * n);
  const sp = settle(spirit(sc.world, { seed, x: size * 3.2, y: sc.world.y0, look }), sc.world, 2.5);
  sc.spirits = [sp];
  sp.mood = 'roll'; sp.speed = 2.1; sp.aim = [W - size * 3, sc.world.y0]; sp.until = 1e9;
  let t = 0;
  for (let k = 0; k < n; k++) {
    for (let e = 0; e < every - 1e-9; e += 1 / 30, t += 1 / 30) frame(sc, 1 / 30, t);
    out.c.splice(k * W * rowH, W * rowH, ...sc.plate.c);
  }
  return out;
}

export { LOOKS };
