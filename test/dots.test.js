// What the core promises: thresholds, a plate as pixels, PNG and SVG, contrast, and shapes.

import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import fc from 'fast-check';
import { bayer, thresholds, Plate, rgba, svg, contrast, luminance, circle, ellipse, lens, union, inter, minus, dotsOf } from '../src/index.js';
import { png } from '../src/node.js';

const size = fc.constantFrom(2, 4, 8, 16);
const unit = fc.double({ min: 0, max: 1, noNaN: true });

test('a grid holds every threshold once, and none at 0 or 1', () => {
  for (const n of [2, 4, 8, 16]) {
    const got = [...bayer(n)].sort((a, b) => a - b);
    assert.deepEqual(got, Array.from({ length: n * n }, (_, k) => (k + 0.5) / (n * n)));
  }
  assert.throws(() => bayer(3), RangeError);
  assert.throws(() => bayer(32), RangeError);
});

test('a flat tone lights its share of the dots, and a lighter tone never fewer', () => {
  fc.assert(fc.property(size, unit, unit, fc.integer({ min: -64, max: 64 }), fc.integer({ min: -64, max: 64 }), (n, a, b, ox, oy) => {
    const lit = thresholds({ size: n }), [lo, hi] = a < b ? [a, b] : [b, a];
    let count = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dark = lit(lo, ox + x, oy + y), light = lit(hi, ox + x, oy + y);
      assert.ok(light || !dark, 'a dot lit for the darker tone is lit for the lighter');
      if (dark) count++;
    }
    // any tile of the grid, wherever it starts: as many dots as there are thresholds under the tone
    assert.equal(count, Math.min(n * n, Math.max(0, Math.ceil(lo * n * n - 0.5))));
  }));
});

test('the grid keeps still: a dot answers the same one whole grid away, in any direction', () => {
  const far = fc.integer({ min: -4096, max: 4096 });
  fc.assert(fc.property(size, unit, far, far, fc.integer({ min: -5, max: 5 }), fc.integer({ min: -5, max: 5 }), (n, t, x, y, i, j) => {
    const lit = thresholds({ size: n });
    assert.equal(lit(t, x, y), lit(t, x + i * n, y + j * n));
  }));
});

test('a floor keeps the dark dark and the light light', () => {
  const far = fc.integer({ min: -64, max: 64 });
  fc.assert(fc.property(size, fc.double({ min: 0, max: 0.45, noNaN: true }), unit, far, far, (n, floor, t, x, y) => {
    const lit = thresholds({ size: n, floor });
    assert.equal(lit(floor * t, x, y), false);
    assert.equal(lit(1 - floor * t, x, y), true);
  }));
  assert.throws(() => thresholds({ floor: 0.5 }), RangeError);
  assert.throws(() => thresholds({ floor: -0.1 }), RangeError);
});

// A small plate with any inks on any dots.
const INKS = ['#0b0f0a', '#a9c58a', '#e3b15c', '#ffffff', '#000000'];
const plate = fc.integer({ min: 1, max: 12 }).chain((w) => fc.integer({ min: 1, max: 12 }).chain((h) =>
  fc.array(fc.option(fc.constantFrom(...INKS)), { minLength: w * h, maxLength: w * h }).map((c) => Object.assign(new Plate(w, h), { c }))));
const scale = fc.integer({ min: 1, max: 4 });

function wordAt({ width, data }, x, y) {
  const i = (y * width + x) * 4;
  return (data[i] | data[i + 1] << 8 | data[i + 2] << 16 | data[i + 3] << 24) >>> 0;
}

test('as pixels, every dot is a square of its own ink and an empty dot is clear', () => {
  fc.assert(fc.property(plate, scale, (p, s) => {
    const px = p.pixels(s);
    assert.equal(px.width, p.w * s); assert.equal(px.height, p.h * s); assert.equal(px.data.length, px.width * px.height * 4);
    for (let y = 0; y < px.height; y++) for (let x = 0; x < px.width; x++) {
      const col = p.at(Math.floor(x / s), Math.floor(y / s));
      assert.equal(wordAt(px, x, y), col ? rgba(col) : 0);
    }
  }));
});

// Enough of a PNG reader to take back what png() wrote: the chunks in order, and rows with no filter.
function unpng(bytes) {
  assert.deepEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const chunks = [];
  for (let at = 8; at < bytes.length;) {
    const len = bytes.readUInt32BE(at);
    chunks.push({ type: bytes.toString('latin1', at + 4, at + 8), body: bytes.subarray(at + 8, at + 8 + len) });
    let crc = 0xffffffff; // worked out here bit by bit, over the chunk's type and body
    for (const byte of bytes.subarray(at + 4, at + 8 + len)) { crc ^= byte; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
    assert.equal(bytes.readUInt32BE(at + 8 + len), (crc ^ 0xffffffff) >>> 0);
    at += 12 + len;
  }
  assert.deepEqual(chunks.map((c) => c.type), ['IHDR', 'IDAT', 'IEND']);
  const head = chunks[0].body, width = head.readUInt32BE(0), height = head.readUInt32BE(4);
  assert.deepEqual([...head.subarray(8)], [8, 6, 0, 0, 0]);
  const raw = inflateSync(chunks[1].body), stride = width * 4, data = new Uint8ClampedArray(stride * height);
  assert.equal(raw.length, (stride + 1) * height);
  for (let y = 0; y < height; y++) { assert.equal(raw[y * (stride + 1)], 0); data.set(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), y * stride); }
  return { width, height, data };
}

test('a PNG read back is the plate as pixels', () => {
  fc.assert(fc.property(plate, scale, (p, s) => {
    assert.deepEqual(unpng(png(p, s)), p.pixels(s));
  }));
});

test('an SVG drawn back is the plate: every inked dot once, in its own ink', () => {
  fc.assert(fc.property(plate, scale, (p, s) => {
    const text = svg(p, { s, title: 'a <plate> & its "dots"' });
    assert.match(text, new RegExp(`^<svg xmlns="http://www.w3.org/2000/svg" width="${p.w * s}" height="${p.h * s}" viewBox="0 0 ${p.w} ${p.h}" `));
    assert.match(text, / role="img"><title>a &lt;plate&gt; &amp; its &quot;dots&quot;<\/title>/);
    assert.match(svg(p, { s }), / aria-hidden="true">(<path|<\/svg>)/, 'with no title it is hidden, never an image without a name');
    const back = new Array(p.w * p.h).fill(null);
    for (const [, col, d] of text.matchAll(/<path fill="([^"]+)" d="([^"]+)"\/>/g)) {
      for (const [, x, y, n, m] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)) {
        assert.equal(n, m);
        for (let i = 0; i < +n; i++) { const at = +y * p.w + +x + i; assert.ok(+x + i < p.w); assert.equal(back[at], null); back[at] = col; }
      }
    }
    assert.deepEqual(back, p.c);
  }));
});

test('contrast is the WCAG ratio: 21 for black on white, 1 for an ink on itself, the same either way round', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.ok(contrast('#767676', '#ffffff') >= 4.5 && contrast('#777777', '#ffffff') < 4.5, 'the grey every checker puts on the line');
  const byte = fc.integer({ min: 0, max: 255 }), col = fc.tuple(byte, byte, byte).map((v) => `rgb(${v.join(', ')})`);
  fc.assert(fc.property(col, col, (a, b) => {
    const k = contrast(a, b);
    assert.equal(k, contrast(b, a));
    assert.ok(k >= 1 && k <= 21);
    assert.equal(contrast(a, a), 1);
    assert.equal(k > 1, luminance(a) !== luminance(b));
  }));
});

const near = (got, want, what) => assert.ok(Math.abs(got - want) <= 1e-9, `${what}: ${got}, not ${want}`);
const turn = fc.double({ min: 0, max: 2 * Math.PI, noNaN: true });
const reach = fc.double({ min: 0.05, max: 0.5, noNaN: true });

test('a circle and an ellipse measure from their edges: under 0 inside, 0 on the rim, over 0 outside', () => {
  const out = fc.double({ min: 0, max: 3, noNaN: true }); // how far along a spoke, in rims: 0 the centre, 1 the rim
  fc.assert(fc.property(unit, unit, reach, reach, fc.double({ min: -180, max: 180, noNaN: true }), turn, out, (cx, cy, rx, ry, rot, t, k) => {
    near(circle(cx, cy, rx)(cx + k * rx * Math.cos(t), cy + k * rx * Math.sin(t)), (k - 1) * rx, 'a circle');
    const c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180), u = k * rx * Math.cos(t), v = k * ry * Math.sin(t);
    const x = cx + u * c - v * s, y = cy + u * s + v * c; // the spoke, turned with the ellipse
    near(ellipse(cx, cy, rx, ry, rot)(x, y), (k - 1) * Math.min(rx, ry), 'an ellipse');
    near(ellipse(cx, cy, rx, rx, rot)(x, y), circle(cx, cy, rx)(x, y), 'an ellipse as wide as it is high is a circle, however it is turned');
  }));
});

test('a lens touches both its ends, is widest midway by its bulge, and is the same on both sides', () => {
  const end = fc.tuple(unit, unit);
  fc.assert(fc.property(end, turn, reach, fc.double({ min: 0.1, max: 1, noNaN: true }), unit, fc.double({ min: -1, max: 1, noNaN: true }), ([x0, y0], t, half, bulge, a, b) => {
    const ax = Math.cos(t), ay = Math.sin(t), mx = x0 + ax * half, my = y0 + ay * half, x1 = x0 + 2 * ax * half, y1 = y0 + 2 * ay * half;
    const leaf = lens(x0, y0, x1, y1, bulge), w = bulge * half;
    const at = (along, across) => leaf(mx + ax * along - ay * across, my + ay * along + ax * across); // from its middle, along it and across it
    near(at(-half, 0), 0, 'one end'); near(at(half, 0), 0, 'the other end');
    near(at(0, 0), -w, 'the middle');
    near(at(0, w), 0, 'its widest, one side'); near(at(0, -w), 0, 'its widest, the other');
    assert.ok(at(half * (1 + 0.01 + a), 0) > 0, 'past an end is outside');
    near(at(a * half, b * w), at(a * half, -b * w), 'side for side');
    near(at(a * half, b * w), at(-a * half, b * w), 'end for end');
  }));
  near(lens(0.2, 0.5, 0.8, 0.5, 1)(0.9, 0.5), circle(0.5, 0.5, 0.3)(0.9, 0.5), 'at a bulge of 1 it is the circle on its ends');
  for (const bulge of [0, -0.2, 1.01, NaN]) assert.throws(() => lens(0, 0, 1, 0, bulge), RangeError); // wider than round is not a leaf
});

test('shapes measure as they did where they were first written, in Python', () => {
  // [shape, its arguments, places, and the distances that first copy gave]
  const cases = [
    [circle, [0.394544, 0.624727, 0.383959], [[1.254865, -0.188084], [-0.279329, -0.122714], [0.70736, 0.788836]], [0.799600861080968, 0.6224071702432172, -0.030708927477714476]],
    [circle, [0.012117, 0.632541, 0.291593], [[0.411471, 1.498623], [-0.277444, 0.445876], [-0.201774, -0.016889]], [0.6621269002013117, 0.05292027252516707, 0.39215306747022693]],
    [ellipse, [0.658263, 0.103629, 0.413398, 0.28027, -48.196545], [[0.996082, 0.862721], [0.511338, -0.359064], [0.655044, 1.083219]], [0.5119606824736382, 0.16996614732597815, 0.5381295225744002]],
    [ellipse, [0.255265, 0.406101, 0.471028, 0.293152, -119.282123], [[-0.037094, 0.605095], [-0.007012, 1.422704], [0.527921, 0.863103]], [0.0596933043468464, 0.5727967887199613, 0.038234124025864215]],
    [lens, [0.466469, 0.374939, 0.039304, 0.421581, 0.517131], [[0.687159, 0.165768], [0.012023, 0.145538], [0.99833, 1.197698]], [0.3039872389133435, 0.21573697476110837, 0.9550941615291055]],
    [lens, [0.352747, 0.057327, 0.858753, 0.176383, 0.321532], [[-0.499189, 0.306613], [1.068431, 1.426586], [0.492358, -0.19922]], [0.8599944586325148, 1.2593333652384016, 0.22356250416778006]],
  ];
  for (const [make, args, places, want] of cases) {
    const shape = make(...args);
    places.forEach(([x, y], i) => near(shape(x, y), want[i], `${make.name || 'shape'}(${args}) at ${x}, ${y}`));
  }
});

test('joined, crossed and cut shapes are inside where they should be; a disc of dots is as big as its circle', () => {
  const part = fc.tuple(unit, unit, fc.double({ min: 0.05, max: 0.5, noNaN: true })).map(([x, y, r]) => circle(x, y, r));
  fc.assert(fc.property(part, part, unit, unit, (a, b, x, y) => {
    const ina = a(x, y) < 0, inb = b(x, y) < 0;
    fc.pre(a(x, y) !== 0 && b(x, y) !== 0);
    assert.equal(union(a, b)(x, y) < 0, ina || inb);
    assert.equal(inter(a, b)(x, y) < 0, ina && inb);
    assert.equal(minus(a, b)(x, y) < 0, ina && !inb);
  }));
  fc.assert(fc.property(fc.integer({ min: 8, max: 96 }), fc.double({ min: 0.1, max: 0.5, noNaN: true }), (n, r) => {
    const dots = dotsOf(circle(0.5, 0.5, r), n), key = new Set(dots.map(([x, y]) => `${x},${y}`));
    // the same left to right and top to bottom, and within one ring of dots of the circle's own area
    for (const [x, y] of dots) assert.ok(key.has(`${n - 1 - x},${y}`) && key.has(`${x},${n - 1 - y}`));
    assert.ok(Math.abs(dots.length - Math.PI * (r * n) ** 2) <= 2 * Math.PI * r * n + 4);
  }));
});
