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
    isLight ? '#fff9ec' : '#101829';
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

// A question may be in an inactive panel. Once the fragment has selected
// it, pass the next Tab to that question instead of the rest of the bar.
if (document.querySelector('.ap-home')) {
  const jump = document.querySelector('.ap-pick-direct');
  const tray = document.querySelector('.ap-pick');
  if (jump && tray) {
    jump.hidden = true;
    tray.hidden = false;
  }
  const places = document.querySelectorAll('.ap-pick a,.ap-mobile-turns a');
  for (const place of places) place.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
    const goal = document.getElementById(place.hash.slice(1));
    if (!goal) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (location.hash !== place.hash || goal.hidden) return;
      const first = goal.querySelector('button[data-guess]');
      const target = !event.detail && first?.getClientRects().length ? first : goal.querySelector('h3');
      target?.focus({preventScroll:true});
    }));
  });
}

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

// Paragraphs added to this edition don't all have a matching translated
// anchor. Keep shared deep links, otherwise choose the nearest section.
// The replay index and the player handle their own chapter and turn URLs.
if (!document.querySelector('battle-replay,#battle-index')) {
  const equivalents = new Map();
  function group(ids, target = '') {
    for (const id of ids.split(' ')) equivalents.set('#'+id, target);
  }
  group('ap-fill chart-alt chart-desc chart-value pursuit chase-title day-02 day-03 day-04 day-05 day-title-2 day-title-3 day-title-4 day-title-5', 'ladder-climb');
  group('same-ending','results');
  group('four-days rating-history','ladder-climb');
  group('first-error first-question first-outcome first-order first-field first-trial home-method', 'rsi-diagram');
  group('how-it-works training-loop training-title training-heading new-prompt prompt-heading evidence-title research-method method-summary step-review step-revise step-rerun example-swap study-order study-field study-outcome study-evidence change-test evidence-table', 'evolution');
  group('third-guess third-result', 'intuition');
  group('target-study why-read choice-read', 'target-study');
  group('why-pivot why-loss countdown-study health-study choice-pivot choice-loss film-caption film-modal film-title', 'case-studies');
  group('observation-heading return return-title morning-run no-move no-move-title caption-top caption-drop caption-fifth', 'evidence');
  group('proof-title', 'timestamp');
  group('result-title', 'official-record');
  group('news-title', 'archive-title');
  group('notes-after notes-before notes-during stage-0 stage-1 stage-2', 'field-notes');
  group('roll-plan-A roll-plan-B meeting-records partner-result-attack partner-result-plot room-value-1 room-value-4', 'observation-1');
  group('mail', 'mail-heading');
  group('divide gxe when-first second-seat twenty two-numbers last-rain one-hp split turn-four turn-seven');
  group('site-header ours who-title choices choices-title show-bots show-bots-title declaration declaration-title');
  group('materials sources-title brief brief-title cite cite-title skip-count skip-count-heading reading-options options-heading');
  function alignTranslations() {
    const key = location.hash;
    if (!equivalents.has(key) || !document.getElementById(key.slice(1))) return;
    const target = equivalents.get(key);
    for (const link of document.querySelectorAll('[data-language-link]')) {
      if (link.hash !== (target ? '#' + target : '')) link.hash = target;
    }
  }
  // Run after the common three-language script synchronises the URL.
  for (const event of ['pageshow', 'hashchange', 'popstate', 'ap:date', 'ap:story'])
    window.addEventListener(event, () => requestAnimationFrame(alignTranslations));
  document.querySelector('.ap-language')?.addEventListener('toggle', alignTranslations);
  document.querySelector('.ap-language')?.addEventListener('focusin', alignTranslations);
  alignTranslations();
}

// If the source fails, show an alternate typeset plate. A successful
// request can still replace the text after a change of image size.
const desk = document.querySelector('.desk,.ap-home main,.method-paper');
if (desk) {
  // On a short landscape phone the cue is below the picture. Flip to
  // the salutation when the top of the letter would land behind the bar.
  const card = desk.querySelector('.postcard');
  card?.addEventListener('toggle', () => {
    if (!card.open) return;
    const sheet = card.querySelector('.card-back').getBoundingClientRect();
    const start = header.getBoundingClientRect().bottom;
    if (sheet.top < start || sheet.bottom > innerHeight && sheet.top > start + 24)
      card.scrollIntoView({block:'start',behavior:'instant'});
  });

  function markPrint(event) {
    const image = event.target;
    if (image instanceof HTMLImageElement)
      image.toggleAttribute('data-unavailable',event.type === 'error');
  }
  desk.addEventListener('error',markPrint,true);
  desk.addEventListener('load',markPrint,true);
  for (const image of desk.querySelectorAll('img')) {
    if (image.complete && !image.naturalWidth) image.setAttribute('data-unavailable','');
  }
}

// A missing decorative layer should leave a clean, typeset illustration.
// Only reveal decoded files. This also catches errors before the script ran.
for (const layer of document.querySelectorAll('.leaf-picture img')) {
  const inspect = () => {
    if (!layer.complete) return;
    layer.toggleAttribute('data-printed', layer.naturalWidth > 0);
    layer.toggleAttribute('data-unavailable', !layer.naturalWidth);
  };
  layer.addEventListener('load', inspect);
  layer.addEventListener('error', inspect);
  inspect();
}

/* Keep a direct link to the original standings when a crop is unavailable. */
for (const print of document.querySelectorAll('.score-print>a[aria-label]>img, .edition-crop>a[aria-label]>img')) {
  const inspect = () => {
    if (print.complete) print.parentElement.toggleAttribute('data-missing-proof', !print.naturalWidth);
  };
  print.addEventListener('error', inspect);
  print.addEventListener('load', inspect);
  inspect();
}
