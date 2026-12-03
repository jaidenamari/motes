// Node: write the study's pictures as PNGs into out/spirits/, to look at them without a browser, and the
// one still the README shows beside this file.
//   node studies/spirits/frames.js [seconds of forest, default 0]
import { mkdirSync, writeFileSync } from 'node:fs';
import { png } from '../../src/node.js';
import { forest, people, frame, bare, settle, looksSheet, strip, KINDS } from './scene.js';
import { spirit } from './spirit.js';

const out = new URL('../../out/spirits/', import.meta.url);
mkdirSync(out, { recursive: true });
const save = (name, plate, s) => writeFileSync(new URL(name, out), png(plate, s));

save('looks.png', looksSheet(), 4);
save('looks-no-eyes.png', looksSheet({ eyes: false, sizes: [4, 5.5, 8, 12, 20] }), 4);
for (const look of KINDS) save(`strip-${look}.png`, strip({ look }), 3);

const seconds = Number(process.argv[2] ?? 0), fps = 15, sc = people(forest(), 6, { seed: 3 });
let t = 0;
for (let i = 0; i < 20 * 30; i++, t += 1 / 30) frame(sc, 1 / 30, t); // let them get about for a while before the first picture
save('forest.png', sc.plate, 3);
writeFileSync(new URL('./forest.png', import.meta.url), png(sc.plate, 2));
for (let f = 0; f < seconds * fps; f++) {
  for (let k = 0; k < 2; k++, t += 1 / 30) frame(sc, 1 / 30, t);
  save(`forest-${String(f).padStart(4, '0')}.png`, sc.plate, 3);
}

// two, close, on a bare floor: one with eyes and one without, as on the page
const near = bare(290, 64, 54, 12);
near.spirits = [spirit(near.world, { seed: 5, x: 95, y: 54, look: 'coal', eyes: true }), spirit(near.world, { seed: 8, x: 200, y: 54, look: 'amber', eyes: false })].map((sp) => settle(sp, near.world, 1));
for (let f = 0, u = 0; f < seconds * fps; f++) {
  for (let k = 0; k < 2; k++, u += 1 / 30) frame(near, 1 / 30, u);
  save(`close-${String(f).padStart(4, '0')}.png`, near.plate, 3);
}
console.log(`written to ${out.pathname}`);
