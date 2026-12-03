// Whole pictures. A picture grown from a seed is the same picture tomorrow: the trees of examples/trees.js,
// drawn here, are dot for dot what they were when these prints were taken. The glow is left off: it is a
// blur on a real canvas, and no part of the plate.
//
// A print is the first sixteen hex digits of the SHA-256 of a plate's pixels. A picture changed on purpose
// has its print here changed with it; a print that changes by itself is the fault this file is for.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fc from 'fast-check';
import { Plate } from '../src/index.js';
import * as trees from '../examples/trees.js';

// Node has no canvas, so painting only remembers the plate.
Plate.prototype.paint = function (canvas, s) { canvas.plate = this; canvas.s = s; return canvas; };
const print = (plate) => createHash('sha256').update(plate.pixels().data).digest('hex').slice(0, 16);

test('trees on their own ground are the trees they were', () => {
  const study = (kind, look, seed, W, H) => print(trees.study({}, { kind, look, seed, W, H, glow: false }).plate);
  assert.equal(study('birch', 'winter', 1, 140, 190), '74ba9bd06f537cdd');
  assert.equal(study('alder', 'summer', 2, 140, 190), 'ed7f398db18a9771');
  assert.equal(study('clump', 'lit', 3, 96, 120), 'bf1ce297dec986ff');
  assert.equal(study('bent', 'autumn', 9, 280, 380), '7e7bf64b92888994');
});

test('the icon, at every size it is drawn for', () => {
  const icon = (N, moonlit = false) => print(trees.icon({}, { N, glow: false, moonlit }).plate);
  assert.deepEqual([16, 32, 64, 128, 256].map((N) => icon(N)),
    ['32a8c48ed84ef3c7', 'ee931b70ddcf16c5', '29502f8b7a49e029', '7368f64793fc25f6', '82b9b2872e54c068']);
  assert.equal(icon(256, true), '9aec6ef92bdf1d69');
});

test('the moon, new, at a quarter, full, and waning', () => {
  const moon = (phase) => { const p = new Plate(96, 96); trees.moon(p, 48, 48, 30, phase); return print(p); };
  assert.deepEqual([0, 0.25, 0.5, 0.8].map(moon), ['407ceeebbea61ab3', 'c372519e0a39c9b8', '6932bb037cddb494', 'ace21bcd690e51d2']);
});

test('a grove at night, both plantings, and at the size it was planted for', () => {
  const grove = (opts) => print(trees.grove({}, { glow: false, ...opts }).plate);
  assert.equal(grove({ W: 588, H: 210, planting: 'first' }), 'f0c4d25c0b973e96');
  assert.equal(grove({ W: 588, H: 210, planting: 'second' }), '436e049265b47044');
  assert.equal(grove({}), '3ae655338607ab04');
});

// The looks a study can be asked for, by bark.
const looks = {
  birch: ['winter', 'spring', 'summer', 'autumn', 'unlit', 'lit', 'rose', 'amber', 'blush', 'gilt', 'low', 'far'],
  alder: ['winter', 'spring', 'summer', 'unlit', 'lit'],
};
const tree = fc.constantFrom('birch', 'clump', 'bent', 'broad', 'sapling', 'young', 'alder').chain((kind) =>
  fc.record({ kind: fc.constant(kind), look: fc.constantFrom(...looks[trees.HABIT[kind].bark]), seed: fc.integer({ min: 0, max: 9999 }) }));

test('any tree, of any kind, season, light and seed, drawn twice is one picture, and a picture', () => {
  fc.assert(fc.property(tree, fc.constantFrom([280, 380], [140, 190], [96, 120]), (t, [W, H]) => {
    const once = trees.study({}, { ...t, W, H, glow: false }).plate, again = trees.study({}, { ...t, W, H, glow: false }).plate;
    assert.equal(once.w, W); assert.equal(once.h, H);
    assert.deepEqual(once.c, again.c);
    assert.ok(once.c.some((c) => c !== once.c[0]), 'not one flat ink');
  }), { numRuns: 40 });
});
