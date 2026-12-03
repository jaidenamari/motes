# motes

![A birch grove at night under a full moon, drawn in dots: pale trunks, crowns in green, rose and amber, mist between the rows.](examples/grove.png)

Pictures drawn in dots. Not a filter laid over a picture: the picture is made at the size of its dots, by code, and every dot is one whole ink.

The grove above is `examples/picture.js`. No image went into it: the trees are grown from a seed, and the PNG is written by the few lines of `src/node.js`.

## How it works

1. **A picture is a tone at every dot.** Shapes, noise, and things grown from a seed (a tree, a moon) each say how light a place is, from 0 to 1.
2. **A still grid of thresholds turns a tone into dots.** Each dot has a fixed threshold; it is lit when the tone is over it. A tone of one half lights half the dots, in a pattern that is the same everywhere. The grid keeps still and the picture moves under it, so a picture that changes does not crawl.
3. **An alpha is a tone too.** A layer at 30% does not blend: it lights three dots in ten and leaves the rest alone. Mist, glow and distance are all that one trick, and no dot is ever a mixed colour.
4. **Each size is drawn for itself.** A shape is asked whether each dot's centre is inside it, at the size being drawn. A 16-dot icon is a small drawing, never a large one shrunk.
5. **Chance is seeded.** The same seed is the same picture tomorrow, so a tree can be the same tree in every season.

## Use

It is not on npm. Install it from here, or copy `src/`: it is plain modules with no dependencies.

```sh
npm install github:jaidenamari/motes
```

```js
import { Plate, thresholds, fbm, circle, svg } from 'motes';
import { png } from 'motes/node';
import { writeFileSync } from 'node:fs';

const p = new Plate(64, 64, thresholds({ size: 8, floor: 0.03 })).fill('#0b0f0a');
const moon = circle(0.5, 0.5, 0.36);
p.layer((x, y) => {
  if (moon((x + 0.5) / 64, (y + 0.5) / 64) > 0) return null;       // outside the moon: leave the dot
  return ['#dcd4c1', 0.35 + 0.6 * fbm(x / 9, y / 9)];              // inside: bone, as light as the noise says
});
writeFileSync('moon.png', png(p, 4));                              // each dot 4 pixels square
writeFileSync('moon.svg', svg(p, { s: 4, title: 'a moon' }));
```

On a page, `p.paint(canvas, 4)` puts it on a canvas, and `motes/browser` has two helpers that keep a drawn canvas from going blank when its tab has been in the background.

## What is in it

| File | What |
|---|---|
| `src/thresholds.js` | `bayer(n)`, `thresholds({ size, floor })`, `lit` |
| `src/noise.js` | `hash`, `noise`, `fbm`, `rng(seed)`, `clamp`, `lerp`, `smooth` |
| `src/plate.js` | `Plate` (`dot`, `layer`, `line`, `ring`, `disc`, `fill`, `at`, `pixels`, `paint`), `line` |
| `src/shapes.js` | signed distances: `circle`, `ellipse`, `lens`, `union`, `inter`, `minus`, `dotsOf` |
| `src/inks.js` | `rgb`, `rgba`, `luminance`, `contrast` (WCAG 2), `season(date)` |
| `src/numerals.js` | digits three dots wide and five high |
| `src/svg.js` | a plate as an SVG, one path to an ink |
| `src/node.js` | a plate as a PNG, with nothing but Node |
| `src/browser.js` | `asImage`, `keep` |
| `examples/trees.js` | birches and an alder grown from a seed, in any season and light, down to an icon |
| `examples/picture.js` | the grove at the head of this page |
| `studies/spirits/` | a study: small sticky spirits that roll about a forest floor and notice each other |

The package carries no palette. Inks are yours to bring; `examples/grove-inks.js` holds the ones the example trees use.

## The study

![Small round spirits on a forest floor at night, among pale birch trunks: three amber, one dark, one green, and one of the amber ones half behind a trunk.](studies/spirits/forest.png)

`studies/spirits/` is a page of small round things with gluey stalks, drawn with motes and moved by a small simulation. To read it:

```sh
npm install
npm run study
```

then open `studies/spirits/index.html` in a browser. It says what was looked at, what was taken from each, and what is still wrong with them.

Some of these spirits live among the trees at [spriggansecurity.com](https://spriggansecurity.com), mostly behind them.

## Tests

`npm install`, then `npm test`. It needs Node 20.15 or later. The tests use `fast-check`, and no test leans on a file outside this repository.

- `test/dots.test.js`: thresholds, PNG, SVG, contrast and shapes. A flat tone lights exactly its share of the dots and a lighter tone never fewer; the grid keeps still; a floor keeps the dark dark; a PNG read back and an SVG drawn back are the plate; contrast is the WCAG ratio; a circle, an ellipse and a lens measure 0 on their rims and their own depth inside.
- `test/core.test.js`: the small pieces, and a plate held to a slow one. Chance gives the numbers it gave when the tests were written; a line walks from end to end one neighbouring dot at a time; and after any history of dots, lines, rings, discs, fills and layers, a plate holds what a second plate holds that does each thing the slow way, by asking every dot.
- `test/pictures.test.js`: whole pictures. Trees, the icon at each of its sizes, the moon and a grove, drawn by `examples/trees.js`, are dot for dot what they were when their prints were taken; and any tree of any kind, season, light and seed, drawn twice, is one picture.

## Where it came from

The same few ideas had been written out again each time a drawing needed them: once for a moon and its phases, once for a sheet of trees, once in Python for shapes measured as signed distances. This is those copies made one. Where two of them disagreed the later was kept. While it was being pulled out, tests held it dot for dot to the copies it came from; once it matched they were let go, and the tests now stand by themselves.

## Licence and credits

The code is under the Zero-Clause BSD licence (`LICENSE`): use it for anything, and no credit is asked.

The photographs in `studies/spirits/found/` are other people's, each under its own Creative Commons licence, and those do ask for credit. They, and what else was learned or taken from elsewhere, are in `CREDITS.md`.
