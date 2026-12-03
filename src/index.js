// motes: pictures drawn in dots. What runs anywhere is here; './node.js' writes PNGs, './browser.js' keeps a canvas alive.

export { bayer, thresholds, lit } from './thresholds.js';
export { hash, noise, fbm, rng, clamp, lerp, smooth } from './noise.js';
export { rgb, rgba, luminance, contrast, season } from './inks.js';
export { Plate, line } from './plate.js';
export { circle, ellipse, union, inter, minus, lens, dotsOf } from './shapes.js';
export { numeral, numeralWidth } from './numerals.js';
export { svg, runs } from './svg.js';
