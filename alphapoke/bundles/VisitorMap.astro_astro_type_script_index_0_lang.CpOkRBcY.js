// A previously cached homepage may still import this URL. Discard all outdated
// annotations before displaying the same anonymous artwork as the current home.
const map = document.querySelector('visitor-atlas[data-snapshot]');
if (map) {
  const image = new Image();
  image.alt = '';
  image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  map.querySelectorAll('.atlas-totals,.atlas-table,.atlas-tools,.atlas-bottom span,[data-status],[data-empty]').forEach(el => el.remove());
  const grid = map.querySelector('.atlas-grid');
  if (grid) grid.style.gridTemplateColumns = '1fr';
  const field = map.querySelector('.atlas-surface');
  if (field) field.style.cursor = 'default';
  map.querySelector('[data-points]')?.closest('svg')?.replaceWith(image);
  const line=map.querySelector('.atlas-note');
  if (line) line.replaceChildren(...line.querySelectorAll('a'));
  fetch('/alphapoke/data/visitor-map.json',{cache:'no-cache',credentials:'omit'})
    .then(r=>r.ok?r.json():null)
    .then(data=>{if (typeof data?.image==='string' && data.image.startsWith('data:image/svg+xml;base64,')) image.src=data.image;})
    .catch(()=>{});
}
