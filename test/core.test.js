// The small pieces: chance, easing, a line, an ink as a word, numerals, the season, and a plate held to a slow one.

import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { hash, noise, fbm, rng, clamp, smooth, line, lit, rgb, rgba, Plate, numeral, numeralWidth, season } from '../src/index.js';

const place = fc.integer({ min: -100000, max: 100000 });
const where = fc.double({ min: -5000, max: 5000, noNaN: true });

test('chance is seeded: the numbers a place or a seed gave when this was written, it gives now', () => {
  assert.deepEqual([[0, 0], [1, 2], [-7, 13], [100000, -100000]].map(([x, y]) => hash(x, y)),
    [0, 0.8830856902059168, 0.9535860740579665, 0.15793029591441154]);
  assert.deepEqual([noise(0.5, 0.5), noise(-3.25, 8.75)], [0.4850625472026877, 0.16097484441388588]);
  assert.deepEqual([fbm(1.25, -3.5), fbm(40.1, 7.7, 6)], [0.30358579952153375, 0.5284234264974484]);
  const runs = { // the first three of each seed; seed 0 begins as mulberry32 does wherever it is written down
    0: [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197],
    1: [0.6270739405881613, 0.002735721180215478, 0.5274470399599522],
    407: [0.9665659591555595, 0.33734685694798827, 0.11236854922026396],
    '-1': [0.8964226141106337, 0.189478256739676, 0.7156526781618595],
  };
  for (const [seed, want] of Object.entries(runs)) { const r = rng(+seed); assert.deepEqual([r(), r(), r()], want); }
});

test('hash, noise and fbm stay from 0 up to 1; noise is the hash at whole places and between its corners elsewhere', () => {
  fc.assert(fc.property(place, place, (x, y) => {
    const h = hash(x, y);
    assert.ok(h >= 0 && h < 1);
    assert.equal(noise(x, y), h);
  }));
  fc.assert(fc.property(where, where, fc.integer({ min: 1, max: 7 }), (x, y, octaves) => {
    const xi = Math.floor(x), yi = Math.floor(y), corners = [hash(xi, yi), hash(xi + 1, yi), hash(xi, yi + 1), hash(xi + 1, yi + 1)];
    const n = noise(x, y), f = fbm(x, y, octaves);
    assert.ok(n >= Math.min(...corners) - 1e-12 && n <= Math.max(...corners) + 1e-12);
    assert.ok(f >= 0 && f < 1);
    assert.ok(Math.abs(fbm(x, y, 1) - n) <= 1e-12, 'one octave is the noise itself');
  }));
});

test('two runs from one seed are one run, and every number is from 0 up to 1', () => {
  fc.assert(fc.property(fc.integer(), fc.integer({ min: 1, max: 200 }), (seed, n) => {
    const a = rng(seed), b = rng(seed);
    for (let i = 0; i < n; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); }
  }));
});

test('smooth is 0 at or below its start, 1 at or above its end, a half midway, and never falls; clamp keeps inside', () => {
  fc.assert(fc.property(where, fc.double({ min: 0.001, max: 5000, noNaN: true }), where, where, (a, span, x, x2) => {
    const b = a + span, [lo, hi] = x < x2 ? [x, x2] : [x2, x];
    assert.equal(smooth(a, b, Math.min(x, a)), 0);
    assert.equal(smooth(a, b, Math.max(x, b)), 1);
    assert.ok(Math.abs(smooth(a, b, a + span / 2) - 0.5) <= 1e-9);
    assert.ok(smooth(a, b, lo) <= smooth(a, b, hi));
    const c = clamp(x, a, b);
    assert.ok(c >= a && c <= b);
    assert.ok(c === (x < a ? a : x > b ? b : x), `clamp gave ${c}`); // ===, so that a -0 is 0
  }));
});

test('a line begins and ends on its ends and walks between them one neighbouring dot at a time', () => {
  const near = fc.double({ min: -60, max: 60, noNaN: true });
  fc.assert(fc.property(near, near, near, near, (x0, y0, x1, y1) => {
    const dots = line(x0, y0, x1, y1), ends = [x0, y0, x1, y1].map((v) => Math.round(v) + 0); // + 0: a -0 is 0 here
    assert.deepEqual(dots[0].map((v) => v + 0), ends.slice(0, 2));
    assert.deepEqual(dots.at(-1).map((v) => v + 0), ends.slice(2));
    assert.equal(dots.length, Math.max(Math.abs(ends[2] - ends[0]), Math.abs(ends[3] - ends[1])) + 1, 'the shortest walk, so no dot twice');
    for (let i = 1; i < dots.length; i++) assert.ok(Math.abs(dots[i][0] - dots[i - 1][0]) <= 1 && Math.abs(dots[i][1] - dots[i - 1][1]) <= 1);
  }));
});

test('an ink is the same word written as #rrggbb or as rgb(r, g, b): red in the low byte, opaque', () => {
  const byte = fc.integer({ min: 0, max: 255 });
  fc.assert(fc.property(byte, byte, byte, (r, g, b) => {
    const hex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    assert.deepEqual(rgb(hex), [r, g, b]);
    assert.deepEqual(rgb(hex.toUpperCase()), [r, g, b]);
    assert.deepEqual(rgb(`rgb(${r}, ${g}, ${b})`), [r, g, b]);
    assert.equal(rgba(hex), 0xff000000 + b * 65536 + g * 256 + r);
    assert.equal(rgba(`rgb(${r}, ${g}, ${b})`), rgba(hex));
  }));
  assert.throws(() => rgb('#abc'), RangeError);
  assert.throws(() => rgb('moss'), RangeError);
});

// A plate the slow way. For each thing done, every dot of the plate is asked whether it is touched.
class Slow {
  constructor(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(null); }
  put(x, y, ink, a) { if (x >= 0 && y >= 0 && x < this.w && y < this.h && (a >= 1 || lit(a, x, y))) this.c[y * this.w + x] = ink; }
  each(touched, ink, a) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (touched(x, y)) this.put(x, y, ink, a); }
  dot(x, y, ink, a) { this.put(Math.round(x), Math.round(y), ink, a); }
  line(x0, y0, x1, y1, ink, a) { for (const [x, y] of line(x0, y0, x1, y1)) this.put(x, y, ink, a); }
  ring(cx, cy, r, ink, a) { this.each((x, y) => Math.abs(Math.hypot(x - cx, y - cy) - r) <= 0.5, ink, a); }
  disc(cx, cy, r, ink, a) { this.each((x, y) => Math.hypot(x - cx, y - cy) <= r + 0.15, ink, a); }
  fill(ink) { this.c.fill(ink); }
  layer(fn, x0, y0, x1, y1) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const r = x >= x0 && x < x1 && y >= y0 && y < y1 && fn(x, y);
      if (r) this.put(x, y, r[0], r[1]);
    }
  }
}

// A history of things done to a plate.
const ink = fc.constantFrom('#0b0f0a', '#a9c58a', '#e3b15c', '#7fd6c0', 'rgb(220, 212, 193)');
const alpha = fc.oneof(fc.constant(1), fc.double({ min: -0.1, max: 1.1, noNaN: true }));
const on = fc.double({ min: -8, max: 40, noNaN: true }); // on the plate and off its edges, and between dots
const whole = fc.integer({ min: -8, max: 40 });
const step = fc.oneof(
  fc.record({ op: fc.constant('dot'), x: on, y: on, ink, a: alpha }),
  fc.record({ op: fc.constant('line'), x0: on, y0: on, x1: on, y1: on, ink, a: alpha }),
  fc.record({ op: fc.constant('ring'), x: whole, y: whole, r: fc.integer({ min: 0, max: 14 }), ink, a: alpha }),
  fc.record({ op: fc.constant('disc'), x: whole, y: whole, r: fc.integer({ min: 0, max: 14 }), ink, a: alpha }),
  fc.record({ op: fc.constant('fill'), ink }),
  fc.record({ op: fc.constant('layer'), seed: fc.integer(), ink, x0: whole, y0: whole, x1: whole, y1: whole }),
);
function apply(p, s) {
  if (s.op === 'dot') p.dot(s.x, s.y, s.ink, s.a);
  else if (s.op === 'line') p.line(s.x0, s.y0, s.x1, s.y1, s.ink, s.a);
  else if (s.op === 'ring') p.ring(s.x, s.y, s.r, s.ink, s.a);
  else if (s.op === 'disc') p.disc(s.x, s.y, s.r, s.ink, s.a);
  else if (s.op === 'fill') p.fill(s.ink);
  else p.layer((x, y) => { const t = fbm(x / 9 + s.seed % 97, y / 9); return t > 0.35 ? [s.ink, t] : null; }, s.x0, s.y0, s.x1, s.y1);
}

test('a plate, after any history of dots, lines, rings, discs, fills and layers, holds what the slow plate holds', () => {
  fc.assert(fc.property(fc.integer({ min: 1, max: 32 }), fc.integer({ min: 1, max: 32 }), fc.array(step, { maxLength: 30 }), (w, h, steps) => {
    const ours = new Plate(w, h), slow = new Slow(w, h);
    for (const s of steps) {
      apply(ours, s); apply(slow, s);
      assert.deepEqual(ours.c, slow.c);
    }
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      assert.equal(ours.at(x, y), x >= 0 && y >= 0 && x < w && y < h ? slow.c[y * w + x] : null);
    }
  }));
});

test('March to May is the northern spring, and so on round; the south is half a year away', () => {
  const north = [3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3]; // 0 spring, 1 summer, 2 autumn, 3 winter
  for (let month = 0; month < 12; month++) {
    const date = new Date(2026, month, 15);
    assert.equal(season(date), north[month]);
    assert.equal(season(date, { south: true }), (north[month] + 2) % 4);
  }
});

test('a numeral is its digits side by side, three dots wide and five high, with one clear column between', () => {
  assert.deepEqual(numeral(1), [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3], [0, 4], [1, 4], [2, 4]]);
  assert.equal(numeral(8).length, 13);
  fc.assert(fc.property(fc.nat(99999), fc.integer({ min: 1, max: 4 }), (n, scale) => {
    const dots = numeral(n, scale), wide = numeralWidth(n, scale), digits = String(n).split('');
    assert.equal(wide, (digits.length * 4 - 1) * scale);
    for (const [x, y] of dots) assert.ok(x >= 0 && x < wide && y >= 0 && y < 5 * scale && Math.floor(x / scale) % 4 !== 3);
    assert.equal(new Set(dots.map(String)).size, dots.length, 'no dot twice');
    const apart = digits.flatMap((d, place) => numeral(+d, scale).map(([x, y]) => [x + place * 4 * scale, y]));
    assert.deepEqual(dots, apart);
    assert.equal(dots.length, numeral(n).length * scale * scale);
  }));
  assert.throws(() => numeral(-1), RangeError);
  assert.throws(() => numeral(1.5), RangeError);
});
