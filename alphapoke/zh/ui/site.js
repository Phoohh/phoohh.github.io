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
    isLight ? '#f8f5eb' : '#141d20';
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
  if (event.newValue !== 'dark') doc.dataset.theme = 'light';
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
function markSection(atBottom) {
  if (!contents.length) return;
  const at = header.offsetHeight + Math.min(innerHeight * .26, 180);
  let active = contents[0];
  for (const item of contents) {
    if (item.section.getBoundingClientRect().top <= at) active = item;
  }
  // On tall screens a final heading can never scroll up to the reading line.
  // At the bottom preserve the requested heading if it is still in view.
  if (atBottom) {
    const target = contents.find(({link}) => link.hash === location.hash);
    const top = target?.section.getBoundingClientRect().top;
    if (target && top >= header.offsetHeight - 2 && top < innerHeight) active = target;
    else active = contents[contents.length - 1];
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
  const distance = Math.max(1, doc.scrollHeight - window.innerHeight);
  markSection(top > 0 && top + 2 >= distance);
  header.style.setProperty('--progress', String(Math.min(top / distance, 1)));
}
function requestBar() {
  if (!scheduled) requestAnimationFrame(updateBar);
  scheduled = true;
}
for (const name of ['scroll', 'resize', 'pageshow', 'hashchange']) window.addEventListener(name, requestBar, {passive: true});
if ('ResizeObserver' in window) new ResizeObserver(requestBar).observe(document.body);
syncTheme();
updateBar();
