// The study's page. Bundled into page.bundle.js (npm run study) so the page opens from a file.
import { forest, people, frame, bare, settle, looksSheet, strip, KINDS, SIZES } from './scene.js';
import { spirit } from './spirit.js';
import found from './found/sources.json';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// the dots as large as fit the column, in whole pixels
const scale = (canvas, W) => Math.max(1, Math.floor(canvas.parentElement.clientWidth / W));
function show(canvas, plate) {
  const s = scale(canvas, plate.w);
  plate.paint(canvas, s);
  canvas.style.width = `${plate.w * s}px`;
}

// A picture that moves: `tick(dt, t)` gives the plate for the next moment. It runs only while it can be seen.
function moving(canvas, tick, button) {
  let on = !still, seen = false, last = 0, t = 0, raf = 0;
  const loop = (now) => {
    raf = 0;
    if (!on || !seen) return;
    const steps = Math.min(3, Math.round((now - last) / (1000 / 30)));
    if (steps > 0) {
      let plate;
      for (let i = 0; i < steps; i++, t += 1 / 30) plate = tick(1 / 30, t);
      show(canvas, plate); last = now;
    }
    raf = requestAnimationFrame(loop);
  };
  const go = () => { if (!raf && on && seen) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(canvas);
  const label = () => { button.textContent = on ? 'Hold still' : 'Let them move'; button.setAttribute('aria-pressed', String(!on)); };
  button.addEventListener('click', () => { on = !on; label(); go(); });
  label();
  show(canvas, tick(1 / 30, t));
  return { redraw: () => show(canvas, tick(0, t)) };
}

// what was looked at
$('found').append(...found.map((f) => {
  const fig = document.createElement('figure');
  fig.innerHTML = `<a href="${f.page}"><img loading="lazy" alt=""></a><figcaption><b></b> <span></span><br><small></small></figcaption>`;
  fig.querySelector('img').src = `found/${f.file}`;
  fig.querySelector('img').alt = f.name;
  fig.querySelector('b').textContent = `${f.name}.`;
  fig.querySelector('span').textContent = f.brings;
  fig.querySelector('small').textContent = `${f.author}, ${f.license}, Wikimedia Commons`;
  return fig;
}));

// every look at every size, and the larger sizes again without eyes
show($('looks'), looksSheet());
show($('blind'), looksSheet({ eyes: false, sizes: SIZES.slice(3) }));
$('sizes').textContent = SIZES.join(', ');

// two, close: the look chosen, with eyes, and another look, without
{
  const pick = $('close-look'), size = 12;
  let sc;
  const set = () => {
    const other = KINDS[(KINDS.indexOf(pick.value) + 3) % KINDS.length];
    sc = bare(290, 64, 54, size);
    sc.spirits = [spirit(sc.world, { seed: 5, x: 95, y: 54, look: pick.value, eyes: true }), spirit(sc.world, { seed: 8, x: 200, y: 54, look: other, eyes: false })].map((sp) => settle(sp, sc.world, 1));
  };
  pick.append(...KINDS.map((l) => new Option(l, l)));
  set();
  const says = { sit: 'sitting', shift: 'shifting', roll: 'rolling', meet: 'meeting' };
  const m = moving($('close'), (dt, t) => { const p = frame(sc, dt, t); $('mood').textContent = says[sc.spirits[0].mood]; return p; }, $('close-hold'));
  pick.addEventListener('change', () => { set(); m.redraw(); });
}

// how it gets about, as stills
for (const look of ['coal', 'amber']) show($(`strip-${look}`), strip({ look, n: 6, every: 0.3 }));

// the forest
{
  const count = $('count'), boxes = [...document.querySelectorAll('#which input')];
  let seed = 4, sc;
  const fill = () => { const looks = boxes.filter((b) => b.checked).map((b) => b.value); people(sc, Number(count.value), { seed: seed * 3, looks: looks.length ? looks : KINDS }); $('count-says').textContent = count.value; };
  const plant = () => { sc = forest({ seed }); fill(); };
  plant();
  const m = moving($('forest'), (dt, t) => frame(sc, dt, t), $('forest-hold'));
  count.addEventListener('input', () => { fill(); m.redraw(); });
  boxes.forEach((b) => b.addEventListener('change', () => { fill(); m.redraw(); }));
  $('again').addEventListener('click', () => { seed++; plant(); m.redraw(); });
}
