// For a page only: keeping a drawn canvas alive.
//
// A browser may drop a canvas's pixels while its tab is in the background and never ask the page for
// them again; an image it can always decode again. So a finished piece is handed over as an image with
// the canvas's attributes, its label as the image's alt, and each dot kept square; a moving one is
// repainted whenever the page comes back.

export function asImage(canvas) {
  const img = new Image();
  for (const a of canvas.attributes) img.setAttribute(a.name, a.value);
  img.width = canvas.width; img.height = canvas.height;
  img.alt = canvas.getAttribute('aria-label') ?? ''; // a canvas is named by a label, an image by its alt
  img.removeAttribute('aria-label');
  if (img.getAttribute('role') === 'img') img.removeAttribute('role');
  img.style.imageRendering = 'pixelated';
  img.src = canvas.toDataURL();
  if (canvas.parentNode) canvas.replaceWith(img);
  return img;
}

export function keep(canvas, repaint) {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) repaint(); });
  addEventListener('pageshow', (e) => { if (e.persisted) repaint(); });
  canvas.addEventListener('contextrestored', repaint);
}
