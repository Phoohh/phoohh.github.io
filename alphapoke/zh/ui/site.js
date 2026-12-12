// The page works without JS. Enhance native navigation and user preferences.
const doc = document.documentElement;
const header = document.querySelector('.ap-header');
const themeButton = document.querySelector('.ap-mode');
const disclosures = document.querySelectorAll('.ap-menu, .ap-prefs');

function syncTheme() {
  const isLight = doc.dataset.theme === 'light';
  const label = isLight ? '切换到深色模式' : '切换到浅色模式';
  themeButton.title = label;
  themeButton.setAttribute('aria-label', label);
  document.querySelector('meta[name="theme-color"]').content =
    isLight && (!document.body.classList.contains('ap-home') || header.classList.contains('solid')) ? '#fafbff' : '#0a1021';
}
themeButton.hidden = false;
document.querySelector('.ap-sep').hidden = false;
themeButton.addEventListener('click', () => {
  if (doc.dataset.theme === 'light') delete doc.dataset.theme;
  else doc.dataset.theme = 'light';
  try { localStorage.setItem('ap-theme', doc.dataset.theme || 'dark'); } catch {}
  syncTheme();
});
window.addEventListener('storage', (event) => {
  if (event.key !== 'ap-theme') return;
  if (event.newValue === 'light') doc.dataset.theme = 'light';
  else delete doc.dataset.theme;
  syncTheme();
});

function closeMenus(outside) {
  for (const menu of disclosures) {
    if (menu.open && !menu.contains(outside)) menu.open = false;
  }
}
for (const menu of disclosures) {
  menu.addEventListener('toggle', () => { if (menu.open) closeMenus(menu); });
}
document.addEventListener('click', (event) => closeMenus(event.target.closest('a') ? null : event.target));
document.addEventListener('focusin', (event) => closeMenus(event.target));
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  for (const menu of disclosures) {
    if (!menu.open) continue;
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});

const contents = [...document.querySelectorAll('.note-contents a[href^="#"]')]
  .map(link => ({link, section:document.getElementById(link.hash.slice(1))}))
  .filter(item => item.section);
let currentSection;
function markSection() {
  if (!contents.length) return;
  const at = header.offsetHeight + Math.min(innerHeight * .26, 180);
  let active = contents[0];
  for (const item of contents) {
    if (item.section.getBoundingClientRect().top <= at) active = item;
  }
  if (active !== currentSection) {
    currentSection?.link.removeAttribute('aria-current');
    active.link.setAttribute('aria-current','location');
    currentSection = active;
  }
}
let scheduled = false;
function updateBar() {
  scheduled = false;
  const top = Math.max(0, window.scrollY);
  const solid = top > 18;
  if (solid !== header.classList.contains('solid')) {
    header.classList.toggle('solid', solid);
    syncTheme();
  }
  const distance = Math.max(1, doc.scrollHeight - window.innerHeight);
  markSection();
  header.style.setProperty('--progress', String(Math.min(top / distance, 1)));
}
function requestBar() {
  if (!scheduled) requestAnimationFrame(updateBar);
  scheduled = true;
}
for (const name of ['scroll', 'resize', 'pageshow']) window.addEventListener(name, requestBar, {passive: true});
if ('ResizeObserver' in window) new ResizeObserver(requestBar).observe(document.body);
syncTheme();
updateBar();

// Filter the original annotated matches without hiding any turns in the source.
const filmTools = document.querySelector('.film-tools');
if (filmTools) {
  const search = filmTools.querySelector('input');
  const chips = filmTools.querySelectorAll('[data-result]');
  const count = filmTools.querySelector('[role="status"]');
  const empty = document.querySelector('.film-empty');
  const normalise = text => text.toLowerCase().replace(/\s+/g, '');
  const records = Array.from(document.querySelectorAll('.film-row'), element => ({
    element,
    text: normalise(element.textContent),
    result: element.querySelector('.result').textContent.trim().slice(0, 2)
  }));
  let result = '';
  function filter() {
    const term = normalise(search.value);
    let visible = 0;
    records.forEach(({element, text, result: outcome}) => {
      element.hidden = (result && result !== outcome) || !text.includes(term);
      if (!element.hidden) visible++;
    });
    for (const chip of chips) chip.setAttribute('aria-pressed', String(result === chip.dataset.result));
    count.textContent = '共 ' + visible + ' 场';
    empty.hidden = visible !== 0;
  }
  chips.forEach(chip => chip.addEventListener('click', () => { result = chip.dataset.result; filter(); }));
  search.addEventListener('input', filter);
  empty.querySelector('button').addEventListener('click', () => {
    result = '';
    search.value = '';
    filter();
    search.focus();
  });
  filter();
  filmTools.hidden = false;
}
